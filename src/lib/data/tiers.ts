import type { TaskType } from "../types";

export type TierLevel = 1 | 2 | 3;

export interface TierEntry {
  modelIds: string[];
  sourceUrl: string;
}

export type ModelTiers = Record<TaskType, Record<TierLevel, TierEntry>>;

const placeholderEntry = (modelId: string): TierEntry => ({
  modelIds: [modelId],
  sourceUrl: "",
});

const placeholderTaskTiers = (): Record<TierLevel, TierEntry> => ({
  1: placeholderEntry("placeholder-openai-model"),
  2: placeholderEntry("placeholder-openai-model"),
  3: placeholderEntry("placeholder-anthropic-model"),
});

export const MODEL_TIERS: ModelTiers = {
  chat: placeholderTaskTiers(),
  classification_extraction: placeholderTaskTiers(),
  summarisation: placeholderTaskTiers(),
  code_generation: placeholderTaskTiers(),
  rag_qa: placeholderTaskTiers(),
  agentic: placeholderTaskTiers(),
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