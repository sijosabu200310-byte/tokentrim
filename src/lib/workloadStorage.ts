import type { Workload } from "./types";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const providers = new Set(["openai", "anthropic", "google", "mistral", "deepseek", "groq"]);
const taskTypes = new Set(["chat", "classification_extraction", "summarisation", "code_generation", "rag_qa", "agentic"]);
const qualityRequirements = new Set(["frontier", "good_enough", "cheapest"]);

function isWorkloadLine(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const line = value as Record<string, unknown>;
  return typeof line.id === "string" && line.id.length > 0
    && typeof line.provider === "string" && providers.has(line.provider)
    && typeof line.modelId === "string" && line.modelId.length > 0
    && typeof line.requestsPerMonth === "number" && Number.isInteger(line.requestsPerMonth) && line.requestsPerMonth >= 0 && line.requestsPerMonth <= 1_000_000_000
    && typeof line.avgInputTokens === "number" && Number.isFinite(line.avgInputTokens) && line.avgInputTokens >= 1 && line.avgInputTokens <= 2_000_000
    && typeof line.avgOutputTokens === "number" && Number.isFinite(line.avgOutputTokens) && line.avgOutputTokens >= 1 && line.avgOutputTokens <= 2_000_000
    && typeof line.taskType === "string" && taskTypes.has(line.taskType)
    && typeof line.quality === "string" && qualityRequirements.has(line.quality)
    && typeof line.repeatedPrefixShare === "number" && Number.isFinite(line.repeatedPrefixShare) && line.repeatedPrefixShare >= 0 && line.repeatedPrefixShare <= 1
    && typeof line.batchableShare === "number" && Number.isFinite(line.batchableShare) && line.batchableShare >= 0 && line.batchableShare <= 1
    && (line.inferredFields === undefined || (Array.isArray(line.inferredFields) && line.inferredFields.every((field) => typeof field === "string")));
}

export function loadWorkload(storage: StorageLike, key: string): Workload | null {
  try {
    const stored = storage.getItem(key);
    if (!stored) return null;

    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) && parsed.every(isWorkloadLine) ? parsed as Workload : null;
  } catch {
    return null;
  }
}

export function saveWorkload(storage: StorageLike, key: string, workload: Workload): boolean {
  try {
    storage.setItem(key, JSON.stringify(workload));
    return true;
  } catch {
    return false;
  }
}