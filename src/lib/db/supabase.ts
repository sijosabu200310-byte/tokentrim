import "server-only";
import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_RESERVATION_TTL_SECONDS, type UsageStore } from "../usage/store";
import { workloadSchema } from "../validation/workload";
import type { Workload } from "../types";

export function hasSupabaseConfig(): boolean {
  return Boolean(process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function createSupabaseAdminClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) throw new Error("Supabase server configuration is unavailable.");

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export class SupabaseUsageStore implements UsageStore {
  constructor(private readonly client: SupabaseClient = createSupabaseAdminClient()) {}

  async checkRateLimit(ip: string, limit: number, windowMs: number, nowMs = Date.now()) {
    const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
    const windowStart = new Date(windowStartMs).toISOString();
    const key = createHash("sha256").update(ip).digest("hex");
    const { data, error } = await this.client.rpc("check_rate_limit", {
      p_key: key,
      p_window_start: windowStart,
      p_limit: limit,
    });
    if (error) throw new Error("Shared rate limiting is unavailable.");

    const row = Array.isArray(data) ? data[0] : data;
    const allowed = row?.allowed === true;
    return {
      allowed,
      retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((windowStartMs + windowMs - nowMs) / 1000)),
    };
  }

  async reserveDailyBudget(dayKey: string, reservationId: string, estimatedCostUsd: number, dailyLimitUsd: number): Promise<boolean> {
    const { data, error } = await this.client.rpc("reserve_daily_budget", {
      p_day: dayKey,
      p_reservation_id: reservationId,
      p_estimated_cost_usd: estimatedCostUsd,
      p_daily_limit_usd: Math.min(dailyLimitUsd, 5),
      p_stale_after_seconds: DEFAULT_RESERVATION_TTL_SECONDS,
    });
    if (error || typeof data !== "boolean") throw new Error("Shared usage tracking is unavailable.");
    return data;
  }

  async settleDailyBudget(reservationId: string, actualCostUsd: number): Promise<void> {
    const { error } = await this.client.rpc("settle_daily_budget", {
      p_reservation_id: reservationId,
      p_actual_cost_usd: actualCostUsd,
    });
    if (error) throw new Error("Shared usage tracking is unavailable.");
  }
}

export async function saveReportWorkload(id: string, workload: Workload): Promise<void> {
  const { error } = await createSupabaseAdminClient().from("reports").insert({ id, workload });
  if (error) throw new Error("Report storage is unavailable.");
}

export async function getReportWorkload(id: string): Promise<Workload | null> {
  const { data, error } = await createSupabaseAdminClient().from("reports").select("workload").eq("id", id).maybeSingle();
  if (error) throw new Error("Report storage is unavailable.");
  if (!data) return null;

  const parsed = workloadSchema.max(8).safeParse(data.workload);
  return parsed.success ? parsed.data as Workload : null;
}

export function createUsageStore(fallback: UsageStore): UsageStore {
  return hasSupabaseConfig() ? new SupabaseUsageStore() : fallback;
}