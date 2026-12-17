import { buildIntakePrompt } from "../../../lib/intake/prompt";
import { models } from "../../../lib/data/models";
import { parseIntakeResponse } from "../../../lib/validation/intake";
import { createUsageStore } from "../../../lib/db/supabase";
import { InMemoryUsageStore } from "../../../lib/usage/store";
import { mapIntakeFailure } from "../../../lib/intake/errors";

export const runtime = "nodejs";

function envNumber(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function dayKey(now: number) {
  return new Date(now).toISOString().slice(0, 10);
}

export async function POST(request: Request) {
  const usageStore = createUsageStore(new InMemoryUsageStore());
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, reason: "invalid_request", message: "Send a plain-text workload description." });
  }

  const text = typeof (body as { text?: unknown })?.text === "string" ? (body as { text: string }).text.trim() : "";
  const maxChars = envNumber("INTAKE_MAX_INPUT_CHARS", 1500);

  if (!text) {
    return Response.json({ ok: false, reason: "empty", message: "Describe the workload you want to analyze." });
  }
  if (text.length > maxChars) {
    return Response.json({ ok: false, reason: "too_long", message: `Keep the description to ${maxChars} characters or fewer.` });
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const rateLimit = envNumber("INTAKE_RATE_LIMIT_PER_HOUR", 5);
  let rate: { allowed: boolean; retryAfterSeconds: number };
  try {
    rate = await usageStore.checkRateLimit(ip, rateLimit, 60 * 60 * 1000);
  } catch {
    return Response.json({ ok: false, reason: "usage_unavailable", message: "Intake is temporarily unavailable. Please use the manual form." }, { status: 503 });
  }
  if (!rate.allowed) {
    return Response.json({ ok: false, reason: "rate_limit", message: `Too many intake requests. Try again in ${rate.retryAfterSeconds} seconds.` });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const failure = mapIntakeFailure("missing_env");
    return Response.json({ ok: false, ...failure });
  }

  const intakeModel = process.env.INTAKE_MODEL?.trim() || "gemini-3.8-flash";
  const modelInfo = models.find((model) => model.id === intakeModel);
  const inputPrice = modelInfo?.inputPricePerMTok ?? 1.5;
  const outputPrice = modelInfo?.outputPricePerMTok ?? 7.5;
  const estimatedInputTokens = 1500;
  const estimatedOutputTokens = 800;
  const estimateCost = (estimatedInputTokens * inputPrice + estimatedOutputTokens * outputPrice) / 1_000_000;

  const now = Date.now();
  const dailyBudget = envNumber("DAILY_LLM_BUDGET_USD", 2);
  const key = dayKey(now);
  let dailySpend: number;
  try {
    dailySpend = await usageStore.getDailySpend(key);
  } catch {
    return Response.json({ ok: false, reason: "usage_unavailable", message: "Intake is temporarily unavailable. Please use the manual form." }, { status: 503 });
  }
  if (dailySpend + estimateCost >= dailyBudget) {
    return Response.json({ ok: false, reason: "daily_cap", message: "The daily AI intake limit has been reached. Please use the manual form; it is fully available." });
  }

  const rawThinkingBudget = process.env.INTAKE_THINKING_BUDGET?.trim();
  let thinkingConfig: { thinkingBudget: number } | undefined;
  if (rawThinkingBudget) {
    const thinkingBudget = Number(rawThinkingBudget);
    if (Number.isFinite(thinkingBudget) && thinkingBudget >= 0) {
      thinkingConfig = { thinkingBudget };
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(intakeModel)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildIntakePrompt() }] },
        contents: [{ role: "user", parts: [{ text }] }],
        generationConfig: {
          ...(thinkingConfig ? { thinkingConfig } : {}),
          temperature: 0,
          maxOutputTokens: 800,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let errorMessage = "";
      try {
        const errorBody = await response.json() as { error?: { message?: unknown } };
        if (typeof errorBody.error?.message === "string") {
          errorMessage = errorBody.error.message.slice(0, 300);
        }
      } catch {
        // The provider may return a non-JSON error body.
      }
      console.error("Gemini intake HTTP error", response.status, errorMessage);
      const failure = mapIntakeFailure("http_error");
      return Response.json({ ok: false, ...failure });
    }

    const payload = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };

    const usage = payload.usageMetadata;
    const actualInput = typeof usage?.promptTokenCount === "number" ? usage.promptTokenCount : estimatedInputTokens;
    const actualOutput = typeof usage?.candidatesTokenCount === "number" ? usage.candidatesTokenCount : estimatedOutputTokens;
    const callCost = (actualInput * inputPrice + actualOutput * outputPrice) / 1_000_000;
    try {
      await usageStore.addDailySpend(key, callCost);
    } catch {
      console.error("Could not update shared intake usage counter");
    }

    const textPart = payload.candidates?.[0]?.content?.parts?.find((part) => typeof part.text === "string")?.text;
    if (!textPart) {
      const failure = mapIntakeFailure("invalid_json");
      return Response.json({ ok: false, ...failure });
    }

    let raw: unknown;
    try {
      raw = JSON.parse(textPart);
    } catch {
      const failure = mapIntakeFailure("invalid_json");
      return Response.json({ ok: false, ...failure });
    }

    const parsed = parseIntakeResponse(raw);
    if (!parsed.ok) {
      return Response.json({ ok: false, reason: parsed.reason, message: parsed.message });
    }
    return Response.json({ ok: true, lines: parsed.lines });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      const failure = mapIntakeFailure("timeout");
      return Response.json({ ok: false, ...failure });
    }
    if (error instanceof SyntaxError) {
      const failure = mapIntakeFailure("invalid_json");
      return Response.json({ ok: false, ...failure });
    }
    const failure = mapIntakeFailure("network_error");
    return Response.json({ ok: false, ...failure });
  } finally {
    clearTimeout(timeout);
  }
}
