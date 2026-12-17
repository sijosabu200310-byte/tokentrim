import { ImageResponse } from "next/og";
import { getReportWorkload } from "../../../lib/db/supabase";
import { buildPublicReportViewModel } from "../../../lib/reports/publicReport";
import { formatCurrency } from "../../../lib/formatCurrency";

export const alt = "TokenTrim LLM cost savings report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  let annualSavings: number | null = null;
  let currentMonthly = 0;
  let optimisedMonthly = 0;

  try {
    const { id } = await params;
    const workload = await getReportWorkload(id);
    if (workload) {
      const report = buildPublicReportViewModel(workload).report;
      annualSavings = report.annualSavings;
      currentMonthly = report.currentMonthly;
      optimisedMonthly = report.optimisedMonthly;
    }
  } catch {
    annualSavings = null;
  }

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px", background: "#f7f6f0", color: "#171b17", fontFamily: "Arial, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, fontWeight: 700 }}>
        <span>TOKENTRIM</span><span style={{ color: "#536353", fontSize: 18 }}>LLM COST OPTIMIZER</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <span style={{ color: "#526455", fontSize: 24 }}>{annualSavings === null ? "A clearer view of your LLM spend" : "ESTIMATED ANNUAL SAVINGS"}</span>
        <strong style={{ color: "#155b3b", fontSize: annualSavings === null ? 68 : 104, lineHeight: 1.05 }}>
          {annualSavings === null ? "Your LLM costs, trimmed." : formatCurrency(annualSavings)}
        </strong>
      </div>
      {annualSavings !== null && (
        <div style={{ display: "flex", gap: 72, borderTop: "2px solid #d5d9cf", paddingTop: 24, fontSize: 24 }}>
          <span>Current <b>{formatCurrency(currentMonthly)}/mo</b></span>
          <span>Optimised <b>{formatCurrency(optimisedMonthly)}/mo</b></span>
        </div>
      )}
    </div>,
    size,
  );
}