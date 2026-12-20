import { randomUUID } from "node:crypto";
import { buildIntakePrompt } from "../../../lib/intake/prompt";
import { getModelPricing, models } from "../../../lib/data/models";
import { parseIntakeRequest, parseIntakeResponse } from "../../../lib/validation/intake";
import { createUsageStore, hasSupabaseConfig } from "../../../lib/db/supabase";
import { InMemoryUsageStore } from "../../../lib/usage/store";
import { mapIntakeFailure } from "../../../lib/intake/errors";
import { readJsonBody } from "../../../lib/http/readJsonBody";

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
  if (!hasSupabaseConfig()) {
    return Response.json({ ok: false, reason: "usage_unavailable", message: "Intake is temporarily unavailable. Please use the manual form." }, { status: 503 });
  }

  const bodyResult = await readJsonBody(request, 8 * 1024);
  if (!bodyResult.ok) {
    const tooLarge = bodyResult.reason === "too_large";
    return Response.json({
      ok: false,
      reason: tooLarge ? "too_large" : "invalid_request",
      message: tooLarge ? "This request is too large. Keep the description within the character limit." : "Send a valid JSON workload description.",
    }, { status: tooLarge ? 413 : 400 });
  }

  const parsedRequest = parseIntakeRequest(bodyResult.value);
  if (!parsedRequest.ok) {
    return Response.json({ ok: false, reason: "invalid_request", message: "Send a plain-text workload description." }, { status: 400 });
  }

  const text = parsedRequest.text;
  const maxChars = Math.min(1500, envNumber("INTAKE_MAX_INPUT_CHARS", 1500));

  if (!text) {
    return Response.json({ ok: false, reason: "empty", message: "Describe the workload you want to analyze." });
  }
  if (text.length > maxChars) {
    return Response.json({ ok: false, reason: "too_long", message: `Keep the description to ${maxChars} characters or fewer.` });
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const isDevelopment = process.env.NODE_ENV === "development";
  const rateLimit = envNumber("INTAKE_RATE_LIMIT_PER_HOUR", isDevelopment ? 60 : 5);
  let rate: { allowed: boolean; retryAfterSeconds: number };
  try {
    rate = await usageStore.checkRateLimit(ip, rateLimit, 60 * 60 * 1000);
  } catch {
    return Response.json({ ok: false, reason: "usage_unavailable", message: "Intake is temporarily unavailable. Please use the manual form." }, { status: 503 });
  }
  if (!rate.allowed) {
    return Response.json(
      { ok: false, reason: "rate_limit", message: `Too many intake requests. Try again in ${rate.retryAfterSeconds} seconds.` },
      { status: 429, headers: { "retry-after": String(rate.retryAfterSeconds) } },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const failure = mapIntakeFailure("missing_env");
    return Response.json({ ok: false, ...failure });
  }

  const intakeModel = process.env.INTAKE_MODEL?.trim() || "gemini-3.8-flash";
  const modelInfo = models.find((model) => model.id === intakeModel);
  if (!modelInfo || modelInfo.provider !== "google") {
    return Response.json({ ok: false, reason: "intake_disabled", message: "AI intake is not configured for a supported model. You can still fill out the form manually." }, { status: 503 });
  }
  const pricing = getModelPricing(modelInfo);
  const inputPrice = pricing.inputPricePerMTok;
  const outputPrice = pricing.outputPricePerMTok;
  const prompt = buildIntakePrompt();
  const inputTokenReservation = new TextEncoder().encode(`${prompt}\n${text}`).byteLength * 8 + 128;
  const outputTokenReservation = 2400;
  const estimateCost = (inputTokenReservation * inputPrice + outputTokenReservation * outputPrice) / 1_000_000;

  const now = Date.now();
  const dailyBudget = Math.min(5, envNumber("DAILY_LLM_BUDGET_USD", 2));
  if (dailyBudget === 0) {
    return Response.json({ ok: false, reason: "daily_cap", message: "AI intake is paused for today. Please use the manual form; it is fully available." });
  }
  const key = dayKey(now);
  const reservationId = randomUUID();
  let reserved: boolean;
  try {
    reserved = await usageStore.reserveDailyBudget(key, reservationId, estimateCost, dailyBudget);
  } catch {
    return Response.json({ ok: false, reason: "usage_unavailable", message: "Intake is temporarily unavailable. Please use the manual form." }, { status: 503 });
  }
  if (!reserved) {
    return Response.json({ ok: false, reason: "daily_cap", message: "The daily AI intake limit has been reached. Please use the manual form; it is fully available." });
  }

  const rawThinkingBudget = process.env.INTAKE_THINKING_BUDGET?.trim();
  let thinkingBudget = 0;
  if (rawThinkingBudget) {
    const configuredBudget = Number(rawThinkingBudget);
    if (Number.isFinite(configuredBudget) && configuredBudget >= 0) thinkingBudget = Math.min(configuredBudget, 800);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  let costToSettle = estimateCost;
  let settled = false;
  let accountingFailure = false;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(intakeModel)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [{ role: "user", parts: [{ text }] }],
        generationConfig: {
          thinkingConfig: { thinkingBudget },
          temperature: 0,
          maxOutputTokens: 1600,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let errorMessage = "";
      let errorCost = 0;
      try {
        const errorBody = await response.json() as {
          error?: { message?: unknown };
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
        };
        if (typeof errorBody.error?.message === "string") {
          errorMessage = errorBody.error.message.slice(0, 300);
        }
        const errUsage = errorBody.usageMetadata;
        if (typeof errUsage?.promptTokenCount === "number" && typeof errUsage.candidatesTokenCount === "number") {
          const errOutput = errUsage.candidatesTokenCount + (typeof errUsage.thoughtsTokenCount === "number" ? errUsage.thoughtsTokenCount : 0);
          errorCost = (errUsage.promptTokenCount * inputPrice + errOutput * outputPrice) / 1_000_000;
        }
      } catch {
        // The provider may return a non-JSON error body.
      }
      console.error("Gemini intake HTTP error", response.status, errorMessage);
      costToSettle = errorCost;
      try {
        await usageStore.settleDailyBudget(reservationId, costToSettle);
        settled = true;
      } catch {
        accountingFailure = true;
        throw new Error("Daily usage accounting failed.");
      }
      const failure = mapIntakeFailure("http_error");
      return Response.json({ ok: false, ...failure });
    }

    const payload = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
    };

    const usage = payload.usageMetadata;
    if (typeof usage?.promptTokenCount === "number" && typeof usage.candidatesTokenCount === "number") {
      const actualOutput = usage.candidatesTokenCount + (typeof usage.thoughtsTokenCount === "number" ? usage.thoughtsTokenCount : 0);
      costToSettle = (usage.promptTokenCount * inputPrice + actualOutput * outputPrice) / 1_000_000;
    }
    try {
      await usageStore.settleDailyBudget(reservationId, costToSettle);
      settled = true;
    } catch {
      accountingFailure = true;
      throw new Error("Daily usage accounting failed.");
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
    if (!settled) {
      try {
        await usageStore.settleDailyBudget(reservationId, costToSettle);
        settled = true;
      } catch {
        accountingFailure = true;
        console.error("Could not settle shared intake usage reservation");
      }
    }
    if (accountingFailure) {
      return Response.json({ ok: false, reason: "usage_unavailable", message: "Intake is temporarily unavailable. Please use the manual form." }, { status: 503 });
    }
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
