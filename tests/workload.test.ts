import { describe, expect, it } from "vitest";
import { workloadLineSchema } from "../src/lib/validation/workload";

describe("workloadLineSchema", () => {
  it("accepts a valid workload line", () => {
    const result = workloadLineSchema.safeParse({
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
    });

    expect(result.success).toBe(true);
  });
});