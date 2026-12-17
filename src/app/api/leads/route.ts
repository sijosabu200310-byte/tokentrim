import { createSupabaseAdminClient, createUsageStore, hasSupabaseConfig } from "../../../lib/db/supabase";
import { readJsonBody } from "../../../lib/http/readJsonBody";
import { InMemoryUsageStore } from "../../../lib/usage/store";
import { parseLeadPayload } from "../../../lib/validation/leads";

export const runtime = "nodejs";

async function sendReportEmail(email: string, reportId: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!apiKey || !from || !siteUrl) return false;

  try {
    const reportUrl = new URL(`/r/${reportId}`, siteUrl).toString();
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Your TokenTrim report",
        text: `Your TokenTrim report is ready: ${reportUrl}`,
        html: `<p>Your TokenTrim report is ready.</p><p><a href="${reportUrl}">View your report</a></p>`,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const usageStore = createUsageStore(new InMemoryUsageStore());
  const bodyResult = await readJsonBody(request, 8 * 1024);
  if (!bodyResult.ok) {
    return Response.json({ error: "Enter a valid email address and try again." }, { status: 400 });
  }

  const parsed = parseLeadPayload(bodyResult.value);
  if (!parsed.ok && parsed.reason === "honeypot") return Response.json({ ok: true, emailSent: false });
  if (!parsed.ok) return Response.json({ error: "Check your email and optional details, then try again." }, { status: 400 });
  if (!hasSupabaseConfig()) return Response.json({ error: "Saving is temporarily unavailable. Please try again later." }, { status: 503 });

  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  try {
    const rate = await usageStore.checkRateLimit(ip, 5, 60 * 60 * 1000);
    if (!rate.allowed) {
      return Response.json({ error: `Too many requests. Try again in ${rate.retryAfterSeconds} seconds.` }, {
        status: 429,
        headers: { "retry-after": String(rate.retryAfterSeconds) },
      });
    }

    const lead = parsed.data;
    const { error } = await createSupabaseAdminClient().from("leads").insert({
      email: lead.email,
      company: lead.company || null,
      role: lead.role || null,
      spend_band: lead.spend_band ?? null,
      kind: lead.kind,
      report_id: lead.report_id ?? null,
    });
    if (error) return Response.json({ error: "We could not save your details. Please try again." }, { status: 400 });

    const emailSent = lead.kind === "report" && lead.report_id
      ? await sendReportEmail(lead.email, lead.report_id)
      : false;
    return Response.json({ ok: true, emailSent });
  } catch {
    return Response.json({ error: "Saving is temporarily unavailable. Please try again later." }, { status: 503 });
  }
}