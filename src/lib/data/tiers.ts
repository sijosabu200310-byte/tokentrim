import { models } from "./models";
import type { ModelTier, TaskType } from "../types";

export type TierLevel = 1 | 2 | 3;

export interface TierEntry {
  modelIds: string[];
  sourceUrl: string;
}

export type ModelTiers = Record<TaskType, Record<TierLevel, TierEntry>>;

function tierEntry(tier: ModelTier): TierEntry {
  const tierModels = models.filter((model) => model.tier === tier);
  return {
    modelIds: tierModels.map((model) => model.id),
    sourceUrl: tierModels[0]?.sourceUrl ?? "",
  };
}

const taskTiers = (): Record<TierLevel, TierEntry> => ({
  1: tierEntry("flagship"),
  2: tierEntry("mid"),
  3: tierEntry("small"),
});

export const MODEL_TIERS: ModelTiers = {
  chat: taskTiers(),
  classification_extraction: taskTiers(),
  summarisation: taskTiers(),
  code_generation: taskTiers(),
  rag_qa: taskTiers(),
  agentic: taskTiers(),
};

export const ENGINE_ASSUMPTIONS = {
  committedDiscount: 0.2,
  routingShare: {
    classification_extraction: 0.7,
    chat: 0.5,
    rag_qa: 0.5,
    summarisation: 0.5,
    code_generation: 0.3,
    agentic: 0.2,
  } satisfies Record<TaskType, number>,
  routingTargetTier: "small" as const,
};