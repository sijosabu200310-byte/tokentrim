export const DEFAULT_RESERVATION_TTL_SECONDS = 300;
export const DEFAULT_RESERVATION_TTL_MS = DEFAULT_RESERVATION_TTL_SECONDS * 1000;

export interface UsageStore {
  checkRateLimit(ip: string, limit: number, windowMs: number, nowMs?: number): { allowed: boolean; retryAfterSeconds: number } | Promise<{ allowed: boolean; retryAfterSeconds: number }>;
  reserveDailyBudget(dayKey: string, reservationId: string, estimatedCostUsd: number, dailyLimitUsd: number): boolean | Promise<boolean>;
  settleDailyBudget(reservationId: string, actualCostUsd: number): void | Promise<void>;
}

interface ReservationRecord {
  dayKey: string;
  costUsd: number;
  createdAtMs: number;
  state: "reserved" | "settled" | "expired";
}

// In-memory state is process-local and is only suitable for local development;
// configured deployments use Supabase so serverless instances share counters.
export class InMemoryUsageStore implements UsageStore {
  private readonly requests = new Map<string, number[]>();
  private readonly dailySpend = new Map<string, number>();
  private readonly dailyReserved = new Map<string, number>();
  private readonly reservations = new Map<string, ReservationRecord>();
  private readonly clock: () => number;
  private readonly staleAfterMs: number;

  constructor(clock: () => number = Date.now, staleAfterMs: number = DEFAULT_RESERVATION_TTL_MS) {
    this.clock = clock;
    this.staleAfterMs = Math.max(60_000, staleAfterMs);
  }

  checkRateLimit(ip: string, limit: number, windowMs: number, nowMs?: number) {
    const now = nowMs ?? this.clock();
    const cutoff = now - windowMs;
    const recent = (this.requests.get(ip) ?? []).filter((timestamp) => timestamp > cutoff);

    if (recent.length >= limit) {
      const expiresAt = recent[0] + windowMs;
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((expiresAt - now) / 1000)) };
    }

    recent.push(now);
    this.requests.set(ip, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  private releaseStaleReservations(dayKey: string, nowMs: number) {
    let released = 0;
    for (const reservation of this.reservations.values()) {
      if (
        reservation.dayKey === dayKey &&
        reservation.state === "reserved" &&
        nowMs - reservation.createdAtMs >= this.staleAfterMs
      ) {
        reservation.state = "expired";
        released += reservation.costUsd;
      }
    }
    if (released > 0) {
      const reserved = this.dailyReserved.get(dayKey) ?? 0;
      this.dailyReserved.set(dayKey, Math.max(0, reserved - released));
    }
  }

  reserveDailyBudget(dayKey: string, reservationId: string, estimatedCostUsd: number, dailyLimitUsd: number) {
    if (!Number.isFinite(estimatedCostUsd) || estimatedCostUsd <= 0 || !Number.isFinite(dailyLimitUsd) || dailyLimitUsd <= 0 || dailyLimitUsd > 5) {
      throw new Error("Invalid daily budget reservation.");
    }
    if (this.reservations.has(reservationId)) throw new Error("Duplicate daily budget reservation.");

    const nowMs = this.clock();
    this.releaseStaleReservations(dayKey, nowMs);

    const spent = this.dailySpend.get(dayKey) ?? 0;
    const reserved = this.dailyReserved.get(dayKey) ?? 0;
    if (spent + reserved + estimatedCostUsd > dailyLimitUsd) return false;

    this.dailyReserved.set(dayKey, reserved + estimatedCostUsd);
    this.reservations.set(reservationId, {
      dayKey,
      costUsd: estimatedCostUsd,
      createdAtMs: nowMs,
      state: "reserved",
    });
    return true;
  }

  settleDailyBudget(reservationId: string, actualCostUsd: number) {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) throw new Error("Daily budget reservation was not found.");
    if (!Number.isFinite(actualCostUsd) || actualCostUsd < 0) throw new Error("Invalid actual usage cost.");
    if (reservation.state === "settled") return;

    if (reservation.state === "reserved") {
      const reserved = this.dailyReserved.get(reservation.dayKey) ?? 0;
      this.dailyReserved.set(reservation.dayKey, Math.max(0, reserved - reservation.costUsd));
    }
    this.dailySpend.set(reservation.dayKey, (this.dailySpend.get(reservation.dayKey) ?? 0) + actualCostUsd);
    reservation.state = "settled";
  }
}
