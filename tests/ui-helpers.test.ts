import { describe, expect, it } from "vitest";
import { formatCurrency } from "../src/lib/formatCurrency";
import { getReportSaveMessage } from "../src/lib/reportSaveMessage";
import { loadWorkload, saveWorkload } from "../src/lib/workloadStorage";
import type { StorageLike } from "../src/lib/workloadStorage";
import type { Workload } from "../src/lib/types";

describe("UI helpers", () => {
  it("formats USD with two decimal places", () => {
    expect(formatCurrency(1234.5)).toBe("$1,234.50");
  });

  it("reports whether the saved report link was emailed", () => {
    expect(getReportSaveMessage(true)).toBe("Saved. We emailed you the report link.");
    expect(getReportSaveMessage(false)).toBe("Saved. We could not send the email right now, so copy your report link below.");
  });

  it("round-trips validated workload state through injected storage", () => {
    const values = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value); },
    };
    const workload: Workload = [{
      id: "support-chat",
      provider: "openai",
      modelId: "gpt-6-astra",
      requestsPerMonth: 40000,
      avgInputTokens: 3000,
      avgOutputTokens: 400,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixShare: 0.6,
      batchableShare: 0.1,
    }];

    expect(saveWorkload(storage, "workload", workload)).toBe(true);
    expect(loadWorkload(storage, "workload")).toEqual(workload);
  });
});