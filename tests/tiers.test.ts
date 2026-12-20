import { describe, expect, it } from "vitest";
import { getModelPricing, models } from "../src/lib/data/models";
import { MODEL_TIERS } from "../src/lib/data/tiers";

describe("MODEL_TIERS catalog references", () => {
  it("uses catalog model ids and gives every tier entry a source URL", () => {
    const catalogModelIds = new Set(models.map((model) => model.id));

    for (const taskTiers of Object.values(MODEL_TIERS)) {
      for (const tierEntry of Object.values(taskTiers)) {
        expect(tierEntry.sourceUrl.trim()).not.toBe("");
        for (const modelId of tierEntry.modelIds) {
          expect(catalogModelIds.has(modelId)).toBe(true);
        }
      }
    }
  });
});

describe("effective model pricing", () => {
  it("uses Gemini Flash's introductory price until its documented change date", () => {
    const model = models.find((entry) => entry.id === "gemini-3.8-flash");
    expect(model).toBeDefined();
    if (!model) return;

    expect(getModelPricing(model, new Date("2026-12-31T23:59:59Z"))).toEqual({
      inputPricePerMTok: 0.75,
      outputPricePerMTok: 3.75,
      cachedInputPricePerMTok: 0.075,
    });
    expect(getModelPricing(model, new Date("2027-01-01T00:00:00Z"))).toEqual({
      inputPricePerMTok: 1.5,
      outputPricePerMTok: 7.5,
      cachedInputPricePerMTok: 0.15,
    });
  });

  it("keeps models with unverifiable pricing out of the catalog", () => {
    expect(models.some((model) => model.id === "kimi-k2-instruct")).toBe(false);
    expect(models.filter((model) => model.pricingStatus === "manual_review")).toEqual([]);
  });

  it("excludes manual_review models from MODEL_TIERS recommendations", () => {
    const manualReviewIds = new Set(
      models.filter((model) => model.pricingStatus === "manual_review").map((model) => model.id),
    );
    for (const levels of Object.values(MODEL_TIERS)) {
      for (const entry of Object.values(levels)) {
        for (const modelId of entry.modelIds) {
          expect(manualReviewIds.has(modelId)).toBe(false);
        }
      }
    }
  });

  it("uses verified official Groq pricing for gpt-oss-120b and gpt-oss-20b", () => {
    const oss120 = models.find((entry) => entry.id === "gpt-oss-120b");
    const oss20 = models.find((entry) => entry.id === "gpt-oss-20b");
    expect(oss120 && getModelPricing(oss120)).toEqual({
      inputPricePerMTok: 0.33,
      outputPricePerMTok: 0.71,
      cachedInputPricePerMTok: 0.17,
    });
    expect(oss20 && getModelPricing(oss20)).toEqual({
      inputPricePerMTok: 0.17,
      outputPricePerMTok: 0.36,
      cachedInputPricePerMTok: 0.09,
    });
  });
});