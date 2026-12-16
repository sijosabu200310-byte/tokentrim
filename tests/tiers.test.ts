import { describe, expect, it } from "vitest";
import { models } from "../src/lib/data/models";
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