import "server-only";
import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { UsageStore } from "../usage/store";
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

  async getDailySpend(dayKey: string): Promise<number> {
    const { data, error } = await this.client.from("usage_daily").select("spend_usd").eq("day", dayKey).maybeSingle();
    if (error) throw new Error("Shared usage tracking is unavailable.");
    return Number(data?.spend_usd ?? 0);
  }

  async addDailySpend(dayKey: string, costUsd: number): Promise<void> {
    const { error } = await this.client.rpc("add_daily_spend", { p_day: dayKey, p_cost_usd: costUsd });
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