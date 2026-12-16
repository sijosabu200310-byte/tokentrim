import type { TaskType } from "../types";

export type TierLevel = 1 | 2 | 3;

export interface TierEntry {
  modelIds: string[];
  sourceUrl: string;
}

export type ModelTiers = Record<TaskType, Record<TierLevel, TierEntry>>;

const sourceUrl = "https://artificialanalysis.ai/leaderboards/models";

export const MODEL_TIERS: ModelTiers = {
  chat: {
    1: { modelIds: ["claude-opus-5-5", "gpt-6-astra", "gpt-6.1-sol"], sourceUrl },
    2: {
      modelIds: ["claude-sonnet-5-5", "gemini-3.8-flash", "deepseek-v4-1-flash", "gpt-6-luna", "deepseek-v4-pro", "claude-haiku-5-5"],
      sourceUrl,
    },
    3: {
      modelIds: ["gemini-3.1-pro-preview", "mistral-large-4", "gemini-3.5-flash-lite", "mistral-small-4", "gpt-oss-120b", "kimi-k2-instruct", "gpt-oss-20b", "ministral-3-8b"],
      sourceUrl,
    },
  },
  classification_extraction: {
    1: {
      modelIds: ["claude-opus-5-5", "gpt-6-astra", "gpt-6.1-sol", "claude-sonnet-5-5", "gemini-3.8-flash", "deepseek-v4-1-flash", "gpt-6-luna", "deepseek-v4-pro", "claude-haiku-5-5"],
      sourceUrl,
    },
    2: {
      modelIds: ["gemini-3.1-pro-preview", "mistral-large-4", "gemini-3.5-flash-lite", "mistral-small-4", "gpt-oss-120b", "kimi-k2-instruct"],
      sourceUrl,
    },
    3: { modelIds: ["gpt-oss-20b", "ministral-3-8b"], sourceUrl },
  },
  summarisation: {
    1: { modelIds: ["claude-opus-5-5", "gpt-6-astra", "gpt-6.1-sol"], sourceUrl },
    2: {
      modelIds: ["claude-sonnet-5-5", "gemini-3.8-flash", "deepseek-v4-1-flash", "gpt-6-luna", "deepseek-v4-pro", "claude-haiku-5-5"],
      sourceUrl,
    },
    3: {
      modelIds: ["gemini-3.1-pro-preview", "mistral-large-4", "gemini-3.5-flash-lite", "mistral-small-4", "gpt-oss-120b", "kimi-k2-instruct", "gpt-oss-20b", "ministral-3-8b"],
      sourceUrl,
    },
  },
  code_generation: {
    1: { modelIds: ["claude-opus-5-5", "gpt-6-astra", "gpt-6.1-sol"], sourceUrl },
    2: {
      modelIds: ["claude-sonnet-5-5", "gemini-3.8-flash", "deepseek-v4-1-flash", "gpt-6-luna", "deepseek-v4-pro", "claude-haiku-5-5"],
      sourceUrl,
    },
    3: {
      modelIds: ["gemini-3.1-pro-preview", "mistral-large-4", "gpt-oss-120b", "kimi-k2-instruct", "mistral-small-4"],
      sourceUrl,
    },
  },
  rag_qa: {
    1: { modelIds: ["claude-opus-5-5", "gpt-6-astra", "gpt-6.1-sol"], sourceUrl },
    2: {
      modelIds: ["claude-sonnet-5-5", "gemini-3.8-flash", "deepseek-v4-1-flash", "gpt-6-luna", "deepseek-v4-pro", "claude-haiku-5-5"],
      sourceUrl,
    },
    3: {
      modelIds: ["gemini-3.1-pro-preview", "mistral-large-4", "gemini-3.5-flash-lite", "mistral-small-4", "gpt-oss-120b", "kimi-k2-instruct", "gpt-oss-20b", "ministral-3-8b"],
      sourceUrl,
    },
  },
  agentic: {
    1: { modelIds: ["claude-opus-5-5", "gpt-6-astra", "gpt-6.1-sol"], sourceUrl },
    2: {
      modelIds: ["claude-sonnet-5-5", "gemini-3.8-flash", "deepseek-v4-1-flash", "claude-haiku-5-5"],
      sourceUrl,
    },
    3: { modelIds: ["gpt-6-luna", "deepseek-v4-pro"], sourceUrl },
  },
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