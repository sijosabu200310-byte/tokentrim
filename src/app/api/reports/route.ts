import { randomBytes } from "node:crypto";
import { saveReportWorkload, hasSupabaseConfig, createSupabaseAdminClient, createUsageStore } from "../../../lib/db/supabase";
import { readJsonBody } from "../../../lib/http/readJsonBody";
import { InMemoryUsageStore } from "../../../lib/usage/store";
import { workloadSchema } from "../../../lib/validation/workload";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const usageStore = createUsageStore(new InMemoryUsageStore());
  const bodyResult = await readJsonBody(request, 64 * 1024);
  if (!bodyResult.ok) {
    const tooLarge = bodyResult.reason === "too_large";
    return Response.json(
      { error: tooLarge ? "This workload payload is too large." : "Send a valid workload." },
      { status: tooLarge ? 413 : 400 },
    );
  }

  const parsed = workloadSchema.max(8).safeParse((bodyResult.value as { workload?: unknown } | null)?.workload);
  if (!parsed.success) return Response.json({ error: "Check the workload fields and try again." }, { status: 400 });
  if (!hasSupabaseConfig()) return Response.json({ error: "Public sharing is temporarily unavailable." }, { status: 503 });

  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  try {
    const rate = await usageStore.checkRateLimit(ip, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      return Response.json({ error: `Too many reports. Try again in ${rate.retryAfterSeconds} seconds.` }, {
        status: 429,
        headers: { "retry-after": String(rate.retryAfterSeconds) },
      });
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const id = randomBytes(8).toString("base64url").slice(0, 10);
      try {
        await saveReportWorkload(id, parsed.data);
        return Response.json({ id });
      } catch {
        const { data } = await createSupabaseAdminClient().from("reports").select("id").eq("id", id).maybeSingle();
        if (!data && attempt === 2) throw new Error("Unable to persist report.");
      }
    }
  } catch {
    return Response.json({ error: "Could not save this report. Your local results are still available." }, { status: 503 });
  }

  return Response.json({ error: "Could not save this report." }, { status: 503 });
}