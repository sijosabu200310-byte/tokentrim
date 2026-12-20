import { createSupabaseAdminClient, createUsageStore, hasSupabaseConfig } from "../../../lib/db/supabase";
import { readJsonBody } from "../../../lib/http/readJsonBody";
import { InMemoryUsageStore } from "../../../lib/usage/store";
import { parseLeadPayload } from "../../../lib/validation/leads";

export const runtime = "nodejs";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function sendReportEmail(email: string, reportId: string): Promise<boolean> {
  const isProduction = process.env.NODE_ENV === "production";
  const apiKey = (isProduction ? process.env.RESEND_API_KEY_PRODUCTION : process.env.RESEND_API_KEY_DEVELOPMENT)?.trim();
  const from = isProduction
    ? process.env.RESEND_FROM_PRODUCTION?.trim()
    : process.env.RESEND_FROM_DEVELOPMENT?.trim();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!apiKey || !from || !siteUrl) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const baseUrl = new URL(siteUrl);
    if (baseUrl.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && baseUrl.protocol === "http:")) return false;
    const reportUrl = new URL(`/r/${encodeURIComponent(reportId)}`, baseUrl).toString();
    const safeReportUrl = escapeHtml(reportUrl);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Your TokenTrim report",
        text: `Your TokenTrim report is ready: ${reportUrl}`,
        html: `<p>Your TokenTrim report is ready.</p><p><a href="${safeReportUrl}">View your report</a></p>`,
      }),
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  const usageStore = createUsageStore(new InMemoryUsageStore());
  const bodyResult = await readJsonBody(request, 8 * 1024);
  if (!bodyResult.ok) {
    const tooLarge = bodyResult.reason === "too_large";
    return Response.json(
      { error: tooLarge ? "This request is too large." : "Enter a valid email address and try again." },
      { status: tooLarge ? 413 : 400 },
    );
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
    const { data: inserted, error } = await createSupabaseAdminClient().rpc("save_lead_once", {
      p_email: lead.email,
      p_company: lead.company || null,
      p_role: lead.role || null,
      p_spend_band: lead.spend_band ?? null,
      p_kind: lead.kind,
      p_report_id: lead.report_id ?? null,
    });
    if (error || typeof inserted !== "boolean") {
      return Response.json({ error: "We could not save your details. Please try again." }, { status: 503 });
    }
    if (!inserted) return Response.json({ ok: true, emailSent: false, duplicate: true });

    const emailSent = lead.kind === "report" && lead.report_id
      ? await sendReportEmail(lead.email, lead.report_id)
      : false;
    return Response.json({ ok: true, emailSent });
  } catch {
    return Response.json({ error: "Saving is temporarily unavailable. Please try again later." }, { status: 503 });
  }
}