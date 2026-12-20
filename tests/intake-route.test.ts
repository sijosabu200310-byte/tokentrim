import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createUsageStore: vi.fn(),
  hasSupabaseConfig: vi.fn(() => true),
}));

vi.mock("../src/lib/db/supabase", () => mocks);

import { POST } from "../src/app/api/intake/route";

function makeStore() {
  return {
    checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 }),
    reserveDailyBudget: vi.fn().mockResolvedValue(true),
    settleDailyBudget: vi.fn().mockResolvedValue(undefined),
  };
}

function makeRequest(body: string) {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("POST /api/intake", () => {
  let store: ReturnType<typeof makeStore>;

  beforeEach(() => {
    store = makeStore();
    mocks.createUsageStore.mockReturnValue(store);
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("INTAKE_MODEL", "gemini-3.8-flash");
    vi.stubEnv("DAILY_LLM_BUDGET_USD", "2");
    vi.stubEnv("INTAKE_MAX_INPUT_CHARS", "1500");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("rejects an oversized body before parsing or reserving budget", async () => {
    const response = await POST(makeRequest("x".repeat(9_000)));

    expect(response.status).toBe(413);
    expect(store.reserveDailyBudget).not.toHaveBeenCalled();
  });

  it("returns a distinct client error for malformed JSON", async () => {
    const response = await POST(makeRequest("{not-json"));

    expect(response.status).toBe(400);
    expect((await response.json()).reason).toBe("invalid_request");
    expect(store.checkRateLimit).not.toHaveBeenCalled();
  });

  it("rejects input longer than the configured character limit without calling Gemini", async () => {
    const response = await POST(makeRequest(JSON.stringify({ text: "a".repeat(1501) })));

    expect((await response.json()).reason).toBe("too_long");
    expect(store.reserveDailyBudget).not.toHaveBeenCalled();
  });

  it("fails closed and offers manual entry when the shared budget store is unavailable", async () => {
    store.reserveDailyBudget.mockRejectedValue(new Error("database unavailable"));

    const response = await POST(makeRequest(JSON.stringify({ text: "support workload" })));

    expect(response.status).toBe(503);
    expect((await response.json()).message).toContain("manual form");
  });

  it("does not return AI output when usage settlement fails after the provider call", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 100 },
      candidates: [{ content: { parts: [{ text: JSON.stringify({ lines: [] }) }] } }],
    }), { status: 200 })));
    store.settleDailyBudget.mockRejectedValue(new Error("database unavailable"));

    const response = await POST(makeRequest(JSON.stringify({ text: "support workload" })));

    expect(response.status).toBe(503);
    expect((await response.json()).reason).toBe("usage_unavailable");
  });

  it("charges returned provider usage even when its output fails schema validation", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 100 },
      candidates: [{ content: { parts: [{ text: "{\"unexpected\":true}" }] } }],
    }), { status: 200 })));

    const response = await POST(makeRequest(JSON.stringify({ text: "support workload" })));
    const result = await response.json();

    expect(result.ok).toBe(false);
    expect(result.reason).toBe("invalid_shape");
    expect(store.reserveDailyBudget).toHaveBeenCalledOnce();
    expect(store.settleDailyBudget).toHaveBeenCalledOnce();
    expect(store.settleDailyBudget.mock.calls[0][1]).toBeGreaterThan(0);
  });

  it("aborts a provider request at its timeout and settles the reservation", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    })));

    const responsePromise = POST(makeRequest(JSON.stringify({ text: "support workload" })));
    await vi.advanceTimersByTimeAsync(20_000);
    const response = await responsePromise;

    expect((await response.json()).reason).toBe("intake_timeout");
    expect(store.settleDailyBudget).toHaveBeenCalledOnce();
  });

  it("releases the reservation with zero cost on unbilled provider HTTP errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { message: "Service unavailable" },
    }), { status: 503 })));

    const response = await POST(makeRequest(JSON.stringify({ text: "support workload" })));

    expect((await response.json()).reason).toBe("gemini_http_error");
    expect(store.settleDailyBudget).toHaveBeenCalledOnce();
    expect(store.settleDailyBudget.mock.calls[0][1]).toBe(0);
  });

  it("charges reported usageMetadata even when the provider returns an HTTP error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { message: "Rate limited" },
      usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 100 },
    }), { status: 429 })));

    const response = await POST(makeRequest(JSON.stringify({ text: "support workload" })));

    expect((await response.json()).reason).toBe("gemini_http_error");
    expect(store.settleDailyBudget).toHaveBeenCalledOnce();
    expect(store.settleDailyBudget.mock.calls[0][1]).toBeGreaterThan(0);
  });
});