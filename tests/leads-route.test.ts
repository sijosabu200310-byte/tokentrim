import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSupabaseAdminClient: vi.fn(),
  createUsageStore: vi.fn(),
  hasSupabaseConfig: vi.fn(() => true),
}));

vi.mock("../src/lib/db/supabase", () => mocks);

import { POST } from "../src/app/api/leads/route";

function makeRequest(data: unknown) {
  return new Request("http://localhost/api/leads", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.8" },
    body: JSON.stringify(data),
  });
}

describe("POST /api/leads", () => {
  const rpc = vi.fn();
  const checkRateLimit = vi.fn();

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY_PRODUCTION", "production-test-key");
    vi.stubEnv("RESEND_API_KEY_DEVELOPMENT", "development-test-key");
    vi.stubEnv("RESEND_FROM_PRODUCTION", "TokenTrim <reports@example.test>");
    vi.stubEnv("RESEND_FROM_DEVELOPMENT", "TokenTrim <onboarding@resend.dev>");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tokentrim.example.test");
    rpc.mockResolvedValue({ data: true, error: null });
    checkRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    mocks.createSupabaseAdminClient.mockReturnValue({ rpc });
    mocks.createUsageStore.mockReturnValue({ checkRateLimit });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("validates emails before persistence and normalizes case", async () => {
    const invalid = await POST(makeRequest({ email: "bad", kind: "report", report_id: "abcdefghij" }));
    expect(invalid.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();

    const valid = await POST(makeRequest({ email: "Dev@Example.com", kind: "report", report_id: "abcdefghij" }));
    expect(valid.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("save_lead_once", expect.objectContaining({ p_email: "dev@example.com" }));
  });

  it("does not redeliver email for an idempotent duplicate", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(makeRequest({ email: "dev@example.com", kind: "report", report_id: "abcdefghij" }));

    expect(await response.json()).toMatchObject({ ok: true, emailSent: false, duplicate: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the production sender and reports Resend delivery failures without losing the lead", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("rejected", { status: 422 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(makeRequest({ email: "dev@example.com", kind: "report", report_id: "abcdefghij" }));

    const result = await response.json();
    expect(result).toMatchObject({ ok: true, emailSent: false });
    expect(fetchMock).toHaveBeenCalledOnce();
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(request.body)).from).toBe("TokenTrim <reports@example.test>");
    expect(JSON.stringify(result)).not.toContain("production-test-key");
  });

  it("does not persist when shared rate limiting denies the request", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 60 });
    const response = await POST(makeRequest({ email: "dev@example.com", kind: "call" }));

    expect(response.status).toBe(429);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("fails closed when lead persistence fails", async () => {
    rpc.mockResolvedValue({ data: null, error: new Error("database unavailable") });
    const response = await POST(makeRequest({ email: "dev@example.com", kind: "call" }));

    expect(response.status).toBe(503);
  });

  it("returns HTTP 413 for oversized payloads", async () => {
    const response = await POST(new Request("http://localhost/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "x".repeat(9_000),
    }));

    expect(response.status).toBe(413);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("safely escapes query characters in the emailed report link HTML", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tokentrim.example.test/?a=1&b=2");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "email-1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(makeRequest({ email: "dev@example.com", kind: "report", report_id: "abcdefghij" }));

    expect(await response.json()).toMatchObject({ ok: true, emailSent: true });
    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)) as { html: string };
    expect(body.html).toContain("/r/abcdefghij");
    expect(body.html).not.toContain('href="javascript:');
    expect(body.html).not.toContain("&b=2");
  });
});