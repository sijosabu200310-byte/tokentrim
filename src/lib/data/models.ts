// Every price must trace to an official pricing page. See PRICING_SOURCES.md.
import type { ModelInfo } from "@/lib/types";

export const models: ModelInfo[] = [
  // PLACEHOLDER: replace with verified model metadata and official prices.
  {
    id: "placeholder-openai-model",
    provider: "openai",
    displayName: "Placeholder OpenAI model",
    tier: "flagship",
    inputPricePerMTok: 0,
    outputPricePerMTok: 0,
    cachedInputPricePerMTok: null,
    batchDiscount: null,
    sourceUrl: "",
    checkedDate: "",
  },
  // PLACEHOLDER: replace with verified model metadata and official prices.
  {
    id: "placeholder-anthropic-model",
    provider: "anthropic",
    displayName: "Placeholder Anthropic model",
    tier: "flagship",
    inputPricePerMTok: 0,
    outputPricePerMTok: 0,
    cachedInputPricePerMTok: null,
    batchDiscount: null,
    sourceUrl: "",
    checkedDate: "",
  },
];