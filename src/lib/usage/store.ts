export interface UsageStore {
  checkRateLimit(ip: string, limit: number, windowMs: number, nowMs?: number): { allowed: boolean; retryAfterSeconds: number } | Promise<{ allowed: boolean; retryAfterSeconds: number }>;
  getDailySpend(dayKey: string): number | Promise<number>;
  addDailySpend(dayKey: string, costUsd: number): void | Promise<void>;
}

// In-memory state is process-local and is only suitable for local development;
// configured deployments use Supabase so serverless instances share counters.
export class InMemoryUsageStore implements UsageStore {
  private readonly requests = new Map<string, number[]>();
  private readonly dailySpend = new Map<string, number>();
  private readonly clock: () => number;

  constructor(clock: () => number = Date.now) {
    this.clock = clock;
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

  getDailySpend(dayKey: string) {
    return this.dailySpend.get(dayKey) ?? 0;
  }

  addDailySpend(dayKey: string, costUsd: number) {
    this.dailySpend.set(dayKey, this.getDailySpend(dayKey) + costUsd);
  }
}
