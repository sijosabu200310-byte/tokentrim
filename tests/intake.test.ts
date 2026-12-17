import { describe, expect, it } from "vitest";
import { parseIntakeResponse } from "../src/lib/validation/intake";
import { InMemoryUsageStore } from "../src/lib/usage/store";
import { mapIntakeFailure } from "../src/lib/intake/errors";

const validLine = {
  provider: "openai",
  modelId: "gpt-6-astra",
  requestsPerMonth: 40000,
  avgInputTokens: 3000,
  avgOutputTokens: 400,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixShare: 0.6,
  batchableShare: 0.1,
  inferredFields: ["quality"],
};

describe("parseIntakeResponse", () => {
  it("passes a valid payload", () => {
    const result = parseIntakeResponse({ lines: [validLine] });
    expect(result.ok).toBe(true);
  });

  it("maps a recognizable unknown model id and marks modelId inferred", () => {
    const result = parseIntakeResponse({ lines: [{ ...validLine, modelId: "GPT-4-class" }] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines[0].modelId).toBe("gpt-6-astra");
      expect(result.lines[0].inferredFields).toContain("modelId");
    }
  });

  it("rejects an unmapppable unknown model id", () => {
    const result = parseIntakeResponse({ lines: [{ ...validLine, modelId: "totally-unknown-model" }] });
    expect(result.ok).toBe(false);
  });

  it("rejects negative tokens, shares above 1, and wrong shapes", () => {
    expect(parseIntakeResponse({ lines: [{ ...validLine, avgInputTokens: -1 }] }).ok).toBe(false);
    expect(parseIntakeResponse({ lines: [{ ...validLine, repeatedPrefixShare: 1.2 }] }).ok).toBe(false);
    expect(parseIntakeResponse({ line: [validLine] }).ok).toBe(false);
  });

  it("clamps values above existing limits", () => {
    const result = parseIntakeResponse({ lines: [{
      ...validLine,
      requestsPerMonth: 2_000_000_000,
      avgInputTokens: 3_000_000,
      avgOutputTokens: 3_000_000,
      repeatedPrefixShare: 0.5,
      batchableShare: 0.5,
    }] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines[0].requestsPerMonth).toBe(1_000_000_000);
      expect(result.lines[0].avgInputTokens).toBe(2_000_000);
      expect(result.lines[0].avgOutputTokens).toBe(2_000_000);
    }
  });
});

describe("intake failure mapping", () => {
  it("maps missing environment configuration distinctly", () => {
    expect(mapIntakeFailure("missing_env").reason).toBe("intake_disabled");
  });

  it("maps timeout distinctly", () => {
    expect(mapIntakeFailure("timeout").reason).toBe("intake_timeout");
  });

  it("maps Gemini HTTP errors distinctly", () => {
    expect(mapIntakeFailure("http_error").reason).toBe("gemini_http_error");
  });

  it("maps invalid JSON distinctly", () => {
    expect(mapIntakeFailure("invalid_json").reason).toBe("intake_invalid_json");
  });

  it("maps network failures distinctly", () => {
    expect(mapIntakeFailure("network_error").reason).toBe("intake_network_error");
  });
});

describe("InMemoryUsageStore", () => {
  it("rate limits an IP within an injected-clock hour", () => {
    let now = 1_000;
    const store = new InMemoryUsageStore(() => now);

    expect(store.checkRateLimit("203.0.113.1", 2, 60 * 60 * 1000).allowed).toBe(true);
    expect(store.checkRateLimit("203.0.113.1", 2, 60 * 60 * 1000).allowed).toBe(true);

    const blocked = store.checkRateLimit("203.0.113.1", 2, 60 * 60 * 1000);
    expect(blocked.allowed).toBe(false);

    now += 60 * 60 * 1000 + 1;
    expect(store.checkRateLimit("203.0.113.1", 2, 60 * 60 * 1000).allowed).toBe(true);
  });

  it("accumulates daily spend and exposes cap-hit behavior", () => {
    const store = new InMemoryUsageStore(() => 0);
    const day = "2026-12-16";
    store.addDailySpend(day, 1.25);
    store.addDailySpend(day, 0.75);

    const budget = 2;
    const nextEstimate = 0.01;
    expect(store.getDailySpend(day)).toBe(2);
    expect(store.getDailySpend(day) + nextEstimate >= budget).toBe(true);
  });
});
