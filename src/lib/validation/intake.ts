import { z } from "zod";
import { models } from "../data/models";
import type { Provider, QualityRequirement, TaskType } from "../types";

export interface IntakeLine {
  provider: Provider;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  repeatedPrefixShare: number;
  batchableShare: number;
  inferredFields: string[];
}

export type IntakeParseResult =
  | { ok: true; lines: IntakeLine[] }
  | { ok: false; reason: "invalid_shape" | "unknown_model"; message: string };

const lineSchema = z.object({
  provider: z.enum(["openai", "anthropic", "google", "mistral", "deepseek", "groq"]),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().finite().nonnegative(),
  avgInputTokens: z.number().finite().positive(),
  avgOutputTokens: z.number().finite().positive(),
  taskType: z.enum(["chat", "classification_extraction", "summarisation", "code_generation", "rag_qa", "agentic"]),
  quality: z.enum(["frontier", "good_enough", "cheapest"]),
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  batchableShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(z.string()).optional().default([]),
}).strict();

const responseSchema = z.object({ lines: z.array(lineSchema).max(8) }).strict();
const requestSchema = z.object({ text: z.string() }).strict();

export function parseIntakeRequest(raw: unknown): { ok: true; text: string } | { ok: false } {
  const parsed = requestSchema.safeParse(raw);
  return parsed.success ? { ok: true, text: parsed.data.text.trim() } : { ok: false };
}

function mapUnknownModel(provider: Provider, modelId: string): string | null {
  const name = modelId.toLowerCase();
  if (provider === "openai") {
    if (/gpt[- ]?4|gpt4|astra/.test(name)) return "gpt-6-astra";
  }
  if (provider === "anthropic") {
    if (/opus/.test(name)) return "claude-opus-5-5";
    if (/haiku/.test(name)) return "claude-haiku-5-5";
    if (/claude|sonnet/.test(name)) return "claude-sonnet-5-5";
  }
  if (provider === "google") {
    if (/flash/.test(name) || /lite/.test(name)) return "gemini-3.8-flash";
    if (/pro|gemini/.test(name)) return "gemini-3.1-pro-preview";
  }
  if (provider === "mistral") {
    if (/large/.test(name)) return "mistral-large-4";
    if (/small|ministral/.test(name)) return "mistral-small-4";
  }
  if (provider === "deepseek") {
    if (/pro/.test(name)) return "deepseek-v4-pro";
    if (/flash/.test(name)) return "deepseek-v4-1-flash";
  }
  if (provider === "groq") {
    if (/120/.test(name)) return "gpt-oss-120b";
    if (/20/.test(name)) return "gpt-oss-20b";
  }

  return null;
}

export function parseIntakeResponse(raw: unknown): IntakeParseResult {
  const parsed = responseSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, reason: "invalid_shape", message: "The intake result was not in a valid format. Please review the form manually." };
  }

  const lines: IntakeLine[] = [];
  for (const line of parsed.data.lines) {
    let modelId = line.modelId;
    const inferredFields = [...line.inferredFields];

    if (!models.some((model) => model.id === modelId)) {
      const mapped = mapUnknownModel(line.provider, modelId);
      if (!mapped) {
        return { ok: false, reason: "unknown_model", message: `The intake could not map model "${modelId}" to a known model. Please choose one in the form.` };
      }
      modelId = mapped;
      if (!inferredFields.includes("modelId")) inferredFields.push("modelId");
    }

    lines.push({
      ...line,
      modelId,
      requestsPerMonth: Math.min(1_000_000_000, Math.max(0, line.requestsPerMonth)),
      avgInputTokens: Math.min(2_000_000, Math.max(1, line.avgInputTokens)),
      avgOutputTokens: Math.min(2_000_000, Math.max(1, line.avgOutputTokens)),
      repeatedPrefixShare: Math.min(1, Math.max(0, line.repeatedPrefixShare)),
      batchableShare: Math.min(1, Math.max(0, line.batchableShare)),
      inferredFields,
    });
  }

  return { ok: true, lines };
}
