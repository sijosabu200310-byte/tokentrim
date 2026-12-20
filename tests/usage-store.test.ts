import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

import { SupabaseUsageStore } from "../src/lib/db/supabase";

describe("SupabaseUsageStore daily budget RPCs", () => {
  it("fails closed when the atomic reservation RPC fails", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: new Error("database unavailable") });
    const store = new SupabaseUsageStore({ rpc } as unknown as SupabaseClient);

    await expect(store.reserveDailyBudget("2026-12-18", "request-id", 0.1, 2)).rejects.toThrow("Shared usage tracking is unavailable");
    expect(rpc).toHaveBeenCalledWith("reserve_daily_budget", expect.objectContaining({
      p_daily_limit_usd: 2,
      p_stale_after_seconds: 300,
    }));
  });

  it("fails closed when usage settlement fails", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: new Error("database unavailable") });
    const store = new SupabaseUsageStore({ rpc } as unknown as SupabaseClient);

    await expect(store.settleDailyBudget("request-id", 0.1)).rejects.toThrow("Shared usage tracking is unavailable");
    expect(rpc).toHaveBeenCalledWith("settle_daily_budget", {
      p_reservation_id: "request-id",
      p_actual_cost_usd: 0.1,
    });
  });
});