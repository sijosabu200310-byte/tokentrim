import { describe, expect, it } from "vitest";
import { loadWorkload } from "../src/lib/workloadStorage";

const validLine = {
  id: "line-1",
  provider: "openai",
  modelId: "model-1",
  requestsPerMonth: 1000,
  avgInputTokens: 500,
  avgOutputTokens: 200,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixShare: 0.25,
  batchableShare: 0.5,
};

describe("loadWorkload", () => {
  it("loads valid stored workload data without schema dependencies", () => {
    const storage = { getItem: () => JSON.stringify([validLine]), setItem: () => undefined };
    expect(loadWorkload(storage, "workload")).toEqual([validLine]);
  });

  it("rejects malformed or out-of-range stored workload data", () => {
    const storage = { getItem: () => JSON.stringify([{ ...validLine, provider: "unknown" }]), setItem: () => undefined };
    expect(loadWorkload(storage, "workload")).toBeNull();
  });
});