"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import WorkloadLineRow from "./WorkloadLineRow";
import { loadWorkload, saveWorkload } from "../lib/workloadStorage";
import type { Workload, WorkloadLine } from "../lib/types";

const WORKLOAD_KEY = "tokentrim-workload";
const REPORT_KEY = "tokentrim-report-input";
function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: `line-${Math.random().toString(36).slice(2)}`,
    provider: "openai",
    modelId: "gpt-6-astra",
    requestsPerMonth: 1000,
    avgInputTokens: 1000,
    avgOutputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    repeatedPrefixShare: 0,
    batchableShare: 0,
    ...overrides,
  };
}

const exampleWorkload: Workload = [
  makeLine({
    id: "support-chat",
    modelId: "gpt-6-astra",
    requestsPerMonth: 40000,
    avgInputTokens: 3000,
    avgOutputTokens: 400,
    repeatedPrefixShare: 0.6,
    batchableShare: 0.1,
  }),
  makeLine({
    id: "nightly-ticket-tagging",
    modelId: "gpt-6.1-sol",
    requestsPerMonth: 200000,
    avgInputTokens: 500,
    avgOutputTokens: 50,
    taskType: "classification_extraction",
    quality: "cheapest",
    repeatedPrefixShare: 0.2,
    batchableShare: 1,
  }),
];

const IntakePanel = dynamic(() => import("./IntakePanel"), {
  ssr: false,
  loading: () => <div aria-hidden="true" className="h-[344px]" />,
});

export default function WorkloadForm() {
  const router = useRouter();
  const [workload, setWorkload] = useState<Workload>(() => [makeLine({ id: "initial-line" })]);
  const workloadRef = useRef(workload);
  const [isHydrated, setIsHydrated] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [storageNotice, setStorageNotice] = useState("");
  const [clearIntakeNotice, setClearIntakeNotice] = useState(0);
  const [calculating, setCalculating] = useState(false);
  const [enteringLineId, setEnteringLineId] = useState<string | null>(null);
  const [exitingLineId, setExitingLineId] = useState<string | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const saved = loadWorkload(window.localStorage, WORKLOAD_KEY);
      if (saved?.length) setWorkload(saved);
      setIsHydrated(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    workloadRef.current = workload;
    if (!isHydrated) return;
    const timer = window.setTimeout(() => saveWorkload(window.localStorage, WORKLOAD_KEY, workload), 400);
    return () => window.clearTimeout(timer);
  }, [isHydrated, workload]);

  useEffect(() => {
    if (!enteringLineId) return;
    const frame = window.requestAnimationFrame(() => {
      setEnteringLineId((current) => current === enteringLineId ? null : current);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [enteringLineId]);

  const updateLine = useCallback((index: number, patch: Partial<WorkloadLine>, changedField?: string) => {
    setWorkload((current) => current.map((line, lineIndex) => {
      if (lineIndex !== index) return line;
      const next = { ...line, ...patch };
      if (changedField) next.inferredFields = next.inferredFields?.filter((name) => name !== changedField);
      return next;
    }));
  }, []);

  const clearInferredField = useCallback((index: number, field: string) => {
    setWorkload((current) => current.map((line, lineIndex) => {
      if (lineIndex !== index) return line;
      return { ...line, inferredFields: line.inferredFields?.filter((name) => name !== field) };
    }));
  }, []);

  const removeLine = useCallback((index: number) => {
    if (exitingLineId) return;
    const line = workload[index];
    if (!line) return;
    setExitingLineId(line.id);
    window.setTimeout(() => {
      setWorkload((current) => current.filter((item) => item.id !== line.id));
      setExitingLineId((current) => current === line.id ? null : current);
    }, 260);
  }, [exitingLineId, workload]);

  const validateLine = useCallback(async (index: number) => {
    const line = workloadRef.current[index];
    if (!line) return;
    const { workloadLineSchema } = await import("../lib/validation/workload");
    const result = workloadLineSchema.safeParse(line);
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(next)) {
        if (key.startsWith(`${index}.`)) delete next[key];
      }
      if (!result.success) {
        for (const issue of result.error.issues) {
          const field = issue.path[0];
          if (typeof field === "string") next[`${index}.${field}`] ??= issue.message;
        }
      }
      return next;
    });
  }, []);

  function addLine() {
    if (workload.length < 8) {
      const line = makeLine();
      setEnteringLineId(line.id);
      setWorkload((current) => [...current, line]);
    }
  }

  const applyIntakeLines = useCallback((lines: Array<Omit<WorkloadLine, "id">>) => {
    setWorkload(lines.slice(0, 8).map((line, lineIndex) => makeLine({ ...line, id: `intake-line-${lineIndex}-${Date.now()}` })));
    setErrors({});
    setStorageNotice("");
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (calculating) return;
    const { workloadSchema } = await import("../lib/validation/workload");
    const result = workloadSchema.safeParse(workload);
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const [index, field] = issue.path;
        if (typeof index === "number" && typeof field === "string") {
          nextErrors[`${index}.${field}`] ??= issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    if (!saveWorkload(window.localStorage, REPORT_KEY, result.data)) {
      setStorageNotice("Browser storage is unavailable. Allow local storage to calculate a report.");
      return;
    }
    setCalculating(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workload: result.data }),
      });
      const payload = await response.json() as { id?: string };
      if (!response.ok || !payload.id) throw new Error("Public report unavailable.");
      router.push(`/r/${payload.id}`);
    } catch {
      try {
        window.localStorage.setItem("tokentrim-report-fallback-notice", "Public sharing is unavailable right now. This report is calculated locally and stays in this browser.");
      } catch {
        setStorageNotice("Public sharing is unavailable. Your report will be calculated locally.");
      }
      router.push("/results");
    } finally {
      setCalculating(false);
    }
  }

  function useExample() {
    setWorkload(exampleWorkload);
    setErrors({});
    setStorageNotice("");
  }

  function reset() {
    setWorkload([makeLine({ id: "reset-line" })]);
    setErrors({});
    setStorageNotice("");
    setClearIntakeNotice((key) => key + 1);
  }

  return (
    <form onSubmit={submit} noValidate>
      <IntakePanel onApply={applyIntakeLines} clearNoticeKey={clearIntakeNotice} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-stone-300 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-stone-500">Workload inputs</p>
          <p className="mt-1 text-sm text-stone-600">One line for each model and task combination.</p>
        </div>
        <button type="button" onClick={useExample} className="min-h-10 rounded-md border border-stone-400 px-4 text-sm font-semibold text-stone-800 transition hover:border-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">
          Use example
        </button>
      </div>

      <div className="space-y-5">
        {workload.map((line, index) => {
          const isExiting = line.id === exitingLineId;
          const transitionClass = isExiting ? "line-exiting" : line.id === enteringLineId ? "line-entering" : "";
          return (
            <div key={line.id} className={`line-shell ${transitionClass}`} aria-hidden={isExiting} inert={isExiting}>
              <WorkloadLineRow
                line={line}
                index={index}
                lineCount={workload.length}
                onUpdate={updateLine}
                onClearInferredField={clearInferredField}
                onValidateLine={validateLine}
                onRemove={removeLine}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-300 pt-5">
        <button type="button" onClick={addLine} disabled={workload.length >= 8} className="min-h-11 rounded-md border border-stone-400 px-4 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45">+ Add workload line <span className="ml-1 font-normal text-stone-500">({workload.length}/8)</span></button>
        <div className="flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row">
          <button type="button" onClick={reset} className="min-h-11 rounded-md px-4 text-sm font-semibold text-stone-600 underline decoration-stone-400 underline-offset-4 hover:text-stone-950">Reset</button>
          <button type="submit" disabled={calculating} aria-busy={calculating} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-emerald-900 px-6 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">
            {calculating && <span className="button-spinner" aria-hidden="true" />}
            {calculating ? "Saving report..." : "Calculate savings"} {!calculating && <span aria-hidden="true">-&gt;</span>}
          </button>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{calculating ? "Calculating savings..." : ""}</p>
      {Object.keys(errors).length > 0 && <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900">Some fields need attention. Check the highlighted values above.</p>}
      {storageNotice && <p role="status" className="mt-4 text-sm text-amber-900">{storageNotice}</p>}
    </form>
  );
}