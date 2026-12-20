import { z } from "zod";

export const spendBandSchema = z.enum(["<$1k", "$1k-$10k", "$10k-$50k", "$50k+"]);

export const leadPayloadSchema = z.object({
  email: z.string().trim().min(1).max(254).email().transform((email) => email.toLowerCase()),
  company: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(100).optional().default(""),
  spend_band: spendBandSchema.optional(),
  kind: z.enum(["report", "price_alert", "call"]),
  report_id: z.string().regex(/^[A-Za-z0-9_-]{10}$/).optional(),
  website: z.string().max(500).optional().default(""),
});

export type LeadPayload = z.infer<typeof leadPayloadSchema>;

export function parseLeadPayload(value: unknown):
  | { ok: true; data: LeadPayload }
  | { ok: false; reason: "honeypot" | "invalid" } {
  if (typeof value === "object" && value !== null && "website" in value) {
    const website = (value as { website?: unknown }).website;
    if (typeof website === "string" && website.trim()) return { ok: false, reason: "honeypot" };
  }

  const parsed = leadPayloadSchema.safeParse(value);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, reason: "invalid" };
}