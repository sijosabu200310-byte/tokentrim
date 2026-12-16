import { describe, expect, it } from "vitest";
import { getSavingsVerdict, calculateLine } from "../src/lib/engine/calculate";
import type { ModelTiers } from "../src/lib/data/tiers";
import type { ModelInfo, TaskType, WorkloadLine } from "../src/lib/types";

const taskTypes: TaskType[] = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
];

function makeTiers(level1: string[], level2: string[], level3: string[]): ModelTiers {
  return Object.fromEntries(
    taskTypes.map((taskType) => [
      taskType,
      {
        1: { modelIds: level1, sourceUrl: "https://example.test/tier-1" },
        2: { modelIds: level2, sourceUrl: "https://example.test/tier-2" },
        3: { modelIds: level3, sourceUrl: "https://example.test/tier-3" },
      },
    ]),
  ) as ModelTiers;
}

function model(
  id: string,
  tier: ModelInfo["tier"],
  inputPricePerMTok: number,
  options: Partial<Pick<ModelInfo, "outputPricePerMTok" | "cachedInputPricePerMTok" | "batchDiscount" | "stacksBatchWithCache">> = {},
): ModelInfo {
  return {
    id,
    provider: "openai",
    displayName: id,
    tier,
    inputPricePerMTok,
    outputPricePerMTok: 0,
    cachedInputPricePerMTok: null,
    batchDiscount: null,
    sourceUrl: "https://example.test/pricing",
    checkedDate: "2026-12-16",
    ...options,
  };
}

function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "workload-1",
    provider: "openai",
    modelId: "flagship",
    requestsPerMonth: 1_000_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 0,
    taskType: "chat",
    quality: "frontier",
    repeatedPrefixShare: 0,
    batchableShare: 0,
    ...overrides,
  };
}

describe("calculateLine", () => {
  it("calculates current cost using per-million-token prices", () => {
    const result = calculateLine(
      line({ requestsPerMonth: 1_000, avgInputTokens: 500, avgOutputTokens: 200 }),
      [model("flagship", "flagship", 2, { outputPricePerMTok: 6 })],
      makeTiers(["flagship"], [], []),
    );

    expect(result.currentCost).toBeCloseTo(2.2);
  });

  it("keeps the current model for frontier quality", () => {
    const models = [model("flagship", "flagship", 10), model("small", "small", 1)];
    const result = calculateLine(line(), models, makeTiers(["flagship"], [], ["small"]));

    expect(result.recommendedModelId).toBe("flagship");
    expect(result.leverSavings.downgrade).toBe(0);
    expect(result.leverSavings.routing).toBe(0);
  });

  it("downgrades good_enough quality to the cheapest model in tiers one or two", () => {
    const models = [
      model("flagship", "flagship", 10),
      model("mid", "mid", 4),
      model("small", "small", 1),
    ];
    const result = calculateLine(
      line({ quality: "good_enough" }),
      models,
      makeTiers(["flagship"], ["mid"], ["small"]),
    );

    expect(result.recommendedModelId).toBe("mid");
    expect(result.leverSavings.downgrade).toBe(6_000);
  });

  it("skips caching when the selected model has no cached input price", () => {
    const result = calculateLine(
      line({ repeatedPrefixShare: 0.8 }),
      [model("flagship", "flagship", 3)],
      makeTiers(["flagship"], [], []),
    );

    expect(result.leverSavings.caching).toBe(0);
  });

  it("calculates batch savings on the batchable request share", () => {
    const result = calculateLine(
      line({ quality: "frontier", batchableShare: 0.5 }),
      [model("flagship", "flagship", 2, { batchDiscount: 0.5 })],
      makeTiers(["flagship"], [], []),
    );

    expect(result.currentCost).toBe(2_000);
    expect(result.leverSavings.batch).toBe(500);
  });

  it("avoids double counting and caches the recommended model, not the original", () => {
    const models = [
      model("flagship", "flagship", 10),
      model("mid", "mid", 4, {
        cachedInputPricePerMTok: 1,
        batchDiscount: 0.5,
      }),
      model("small", "small", 50),
    ];
    const result = calculateLine(
      line({ quality: "good_enough", repeatedPrefixShare: 1, batchableShare: 0.5 }),
      models,
      makeTiers(["flagship"], ["mid"], ["small"]),
    );
    const totalLeverSavings = Object.values(result.leverSavings).reduce((sum, saving) => sum + saving, 0);

    expect(result.recommendedModelId).toBe("mid");
    expect(result.leverSavings.caching).toBe(1_500);
    expect(totalLeverSavings).toBeCloseTo(result.currentCost - result.finalCost, 6);
  });

  it("stacks cache and batch discounts only when the model allows it", () => {
    const result = calculateLine(
      line({ repeatedPrefixShare: 1, batchableShare: 0.5 }),
      [
        model("flagship", "flagship", 4, {
          cachedInputPricePerMTok: 1,
          batchDiscount: 0.5,
          stacksBatchWithCache: true,
        }),
      ],
      makeTiers(["flagship"], [], []),
    );

    expect(result.leverSavings.caching).toBe(3_000);
    expect(result.leverSavings.batch).toBe(250);
  });

  it("routes the configured share to a cheaper small model", () => {
    const models = [model("mid", "mid", 4), model("small", "small", 1)];
    const result = calculateLine(
      line({ modelId: "mid", quality: "good_enough" }),
      models,
      makeTiers([], ["mid"], ["small"]),
    );

    expect(result.leverSavings.routing).toBe(1_500);
  });

  it("uses the requested verdict thresholds", () => {
    expect(getSavingsVerdict(49.99)).toBe("efficient");
    expect(getSavingsVerdict(50)).toBe("moderate");
    expect(getSavingsVerdict(1_000)).toBe("moderate");
    expect(getSavingsVerdict(1_000.01)).toBe("high");
  });

  it("never reports negative savings, including zero-volume workloads", () => {
    const result = calculateLine(
      line({ requestsPerMonth: 0, quality: "cheapest", repeatedPrefixShare: 1, batchableShare: 1 }),
      [
        model("flagship", "flagship", 10, { cachedInputPricePerMTok: 1, batchDiscount: 0.5 }),
        model("mid", "mid", 5, { cachedInputPricePerMTok: 1, batchDiscount: 0.5 }),
        model("small", "small", 1, { cachedInputPricePerMTok: 1, batchDiscount: 0.5 }),
      ],
      makeTiers(["flagship"], ["mid"], ["small"]),
    );

    expect(Object.values(result.leverSavings).every((saving) => saving >= 0)).toBe(true);
    expect(result.currentCost - result.finalCost).toBe(0);
  });
});