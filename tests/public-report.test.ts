import { describe, expect, it } from "vitest";
import { buildPublicReportViewModel, buildReportTitle } from "../src/lib/reports/publicReport";
import { parseLeadPayload } from "../src/lib/validation/leads";

const workload = [{
  id: "support-chat",
  provider: "openai" as const,
  modelId: "gpt-6-astra",
  requestsPerMonth: 40000,
  avgInputTokens: 3000,
  avgOutputTokens: 400,
  taskType: "chat" as const,
  quality: "good_enough" as const,
  repeatedPrefixShare: 0.6,
  batchableShare: 0.1,
}];

describe("lead payload validation", () => {
  it("accepts a valid payload and optional spend band", () => {
    expect(parseLeadPayload({ email: "dev@example.com", kind: "report", spend_band: "$1k-$10k" }).ok).toBe(true);
  });

  it("rejects malformed email addresses", () => {
    expect(parseLeadPayload({ email: "not-an-email", kind: "report" })).toEqual({ ok: false, reason: "invalid" });
  });

  it("silently identifies a filled honeypot", () => {
    expect(parseLeadPayload({ email: "dev@example.com", kind: "report", website: "bot" })).toEqual({ ok: false, reason: "honeypot" });
  });

  it("rejects unsupported spend bands", () => {
    expect(parseLeadPayload({ email: "dev@example.com", kind: "report", spend_band: "$1m+" })).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("public report view model", () => {
  it("contains computed report data and no lead identity fields", () => {
    const viewModel = buildPublicReportViewModel(workload);
    const serialized = JSON.stringify(viewModel);

    expect(viewModel.workload).toEqual(workload);
    expect(viewModel.report.currentMonthly).toBeGreaterThan(0);
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("company");
    expect(Object.keys(viewModel)).toEqual(["workload", "report"]);
  });
});

describe("report title", () => {
  it("builds a title from computed annual savings", () => {
    expect(buildReportTitle(1200)).toBe("Save $1,200.00/year on LLM costs");
  });
});