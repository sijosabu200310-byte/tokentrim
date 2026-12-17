import { calculateWorkload } from "../engine/calculate";
import { formatCurrency } from "../formatCurrency";
import type { Workload } from "../types";

export function buildPublicReportViewModel(workload: Workload) {
  return { workload, report: calculateWorkload(workload) };
}

export function buildReportTitle(annualSavings: number): string {
  return `Save ${formatCurrency(annualSavings)}/year on LLM costs`;
}