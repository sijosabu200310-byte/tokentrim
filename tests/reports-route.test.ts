import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSupabaseAdminClient: vi.fn(),
  createUsageStore: vi.fn(),
  hasSupabaseConfig: vi.fn(() => true),
  saveReportWorkload: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../src/lib/db/supabase", () => mocks);

import { POST } from "../src/app/api/reports/route";

const sampleWorkload = [
  {
    id: "line-1",
    provider: "openai",
    modelId: "gpt-6-astra",
    requestsPerMonth: 1000,
    avgInputTokens: 1000,
    avgOutputTokens: 200,
    taskType: "chat",
    quality: "good_enough",
    repeatedPrefixShare: 0,
    batchableShare: 0,
  },
];

describe("POST /api/reports", () => {
  const checkRateLimit = vi.fn();

  beforeEach(() => {
    checkRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    mocks.createUsageStore.mockReturnValue({ checkRateLimit });
    mocks.hasSupabaseConfig.mockReturnValue(true);
    mocks.saveReportWorkload.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns HTTP 413 for oversized payloads", async () => {
    const response = await POST(new Request("http://localhost/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "x".repeat(65 * 1024),
    }));

    expect(response.status).toBe(413);
    expect(checkRateLimit).not.toHaveBeenCalled();
  });

  it("returns HTTP 400 for malformed JSON", async () => {
    const response = await POST(new Request("http://localhost/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad",
    }));

    expect(response.status).toBe(400);
    expect(checkRateLimit).not.toHaveBeenCalled();
  });

  it("initializes the usage store inside the request handler", async () => {
    const callsBefore = mocks.createUsageStore.mock.calls.length;
    const response = await POST(new Request("http://localhost/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ workload: sampleWorkload }),
    }));

    expect(response.status).toBe(200);
    expect(mocks.createUsageStore.mock.calls.length).toBe(callsBefore + 1);
    expect(checkRateLimit).toHaveBeenCalledOnce();
    expect(mocks.saveReportWorkload).toHaveBeenCalledOnce();
  });
});
