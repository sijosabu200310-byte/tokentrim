export type Provider = "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "groq";

export type ModelTier = "flagship" | "mid" | "small";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic";

export type QualityRequirement = "frontier" | "good_enough" | "cheapest";

export interface ModelInfo {
  id: string;
  provider: Provider;
  displayName: string;
  tier: ModelTier;
  inputPricePerMTok: number;
  outputPricePerMTok: number;
  cachedInputPricePerMTok: number | null;
  batchDiscount: number | null;
  stacksBatchWithCache?: boolean;
  sourceUrl: string;
  checkedDate: string;
  pricingStatus?: "manual_review";
  pricingSchedule?: Array<{
    effectiveAt: string;
    inputPricePerMTok: number;
    outputPricePerMTok: number;
    cachedInputPricePerMTok: number | null;
  }>;
}

export interface WorkloadLine {
  id: string;
  provider: Provider;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  repeatedPrefixShare: number;
  batchableShare: number;
  inferredFields?: string[];
}

export type Workload = WorkloadLine[];