import { z } from "zod";

export const providerSchema = z.enum(["openai", "anthropic", "google", "mistral", "deepseek", "groq"]);
export const taskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
]);
export const qualityRequirementSchema = z.enum(["frontier", "good_enough", "cheapest"]);

export const workloadLineSchema = z.object({
  id: z.string().min(1),
  provider: providerSchema,
  modelId: z.string().min(1),
  requestsPerMonth: z.number().int().min(0).max(1_000_000_000),
  avgInputTokens: z.number().min(1).max(2_000_000),
  avgOutputTokens: z.number().min(1).max(2_000_000),
  taskType: taskTypeSchema,
  quality: qualityRequirementSchema,
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  inferredFields: z.array(z.string()).optional(),
});

export const workloadSchema = z.array(workloadLineSchema);

export type WorkloadLineInput = z.infer<typeof workloadLineSchema>;
export type WorkloadInput = z.infer<typeof workloadSchema>;