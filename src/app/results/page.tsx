"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ReportView from "../../components/ReportView";
import { calculateWorkload } from "../../lib/engine/calculate";
import { loadWorkload } from "../../lib/workloadStorage";
import type { WorkloadCalculation } from "../../lib/engine/calculate";

export default function ResultsPage() {
  const router = useRouter();
  const [report, setReport] = useState<WorkloadCalculation | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState("");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const workload = loadWorkload(window.localStorage, "tokentrim-report-input");
      if (!workload?.length) {
        router.replace("/");
        return;
      }
      setFallbackNotice(window.localStorage.getItem("tokentrim-report-fallback-notice") ?? "");
      window.localStorage.removeItem("tokentrim-report-fallback-notice");
      setReport(calculateWorkload(workload));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [router]);

  if (!report) {
    return (
      <main className="mx-auto min-h-[70vh] max-w-6xl px-5 py-16 sm:px-8">
        <div className="h-6 w-40 animate-pulse rounded-sm bg-stone-200" aria-label="Loading report" />
        <div className="mt-6 h-16 max-w-xl animate-pulse rounded-sm bg-stone-200" />
        <div className="mt-8 h-36 rounded-md border border-stone-200 bg-white" />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
      {fallbackNotice && <p role="status" className="mb-6 border-l-2 border-amber-700 bg-amber-50 px-4 py-3 text-sm text-amber-950">{fallbackNotice}</p>}
      <ReportView report={report} />
    </main>
  );
}