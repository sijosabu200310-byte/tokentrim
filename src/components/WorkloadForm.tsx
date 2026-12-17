"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { models } from "../lib/data/models";
import { loadWorkload, saveWorkload } from "../lib/workloadStorage";
import { workloadSchema } from "../lib/validation/workload";
import type { Provider, QualityRequirement, TaskType, Workload, WorkloadLine } from "../lib/types";

const WORKLOAD_KEY = "tokentrim-workload";
const REPORT_KEY = "tokentrim-report-input";
const providers: { id: Provider; label: string }[] = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "google", label: "Google" },
  { id: "mistral", label: "Mistral" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "groq", label: "Groq" },
];
const taskTypes: { id: TaskType; label: string }[] = [
  { id: "chat", label: "Chat" },
  { id: "classification_extraction", label: "Classification / extraction" },
  { id: "summarisation", label: "Summarisation" },
  { id: "code_generation", label: "Code generation" },
  { id: "rag_qa", label: "RAG / question answering" },
  { id: "agentic", label: "Agentic" },
];
const qualityOptions: { id: QualityRequirement; label: string }[] = [
  { id: "frontier", label: "Must stay frontier" },
  { id: "good_enough", label: "Good enough is fine" },
  { id: "cheapest", label: "Cheapest that works" },
];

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

const fieldClass = "min-h-11 w-full rounded-md border border-stone-300 bg-white px-3 text-sm text-stone-950 outline-none transition focus-visible:border-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-800/25";
const labelClass = "mb-1.5 block text-xs font-semibold text-stone-700";

export default function WorkloadForm() {
  const router = useRouter();
  const [workload, setWorkload] = useState<Workload>(() => [makeLine({ id: "initial-line" })]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [storageNotice, setStorageNotice] = useState("");
  const [intakeText, setIntakeText] = useState("");
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState("");
  const [intakeError, setIntakeError] = useState("");
  const [calculating, setCalculating] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const saved = loadWorkload(window.localStorage, WORKLOAD_KEY);
      if (saved?.length) setWorkload(saved);
      setIsHydrated(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (isHydrated) saveWorkload(window.localStorage, WORKLOAD_KEY, workload);
  }, [isHydrated, workload]);

  function clearInferredField(index: number, field: string) {
    setWorkload((current) => current.map((line, lineIndex) => {
      if (lineIndex !== index) return line;
      return { ...line, inferredFields: line.inferredFields?.filter((name) => name !== field) };
    }));
  }

  function updateLine(index: number, patch: Partial<WorkloadLine>, changedField?: string) {
    setWorkload((current) => current.map((line, lineIndex) => {
      if (lineIndex !== index) return line;
      const next = { ...line, ...patch };
      if (changedField) next.inferredFields = next.inferredFields?.filter((name) => name !== changedField);
      return next;
    }));
  }

  function updateNumber(index: number, field: "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens", value: string) {
    updateLine(index, { [field]: value === "" ? 0 : Number(value) }, field);
  }

  function estimated(index: number, field: string) {
    return workload[index]?.inferredFields?.includes(field) === true;
  }

  function estimatedClass(index: number, field: string) {
    return estimated(index, field)
      ? `${fieldClass} border-amber-500 ring-2 ring-amber-200`
      : fieldClass;
  }

  function EstimatedBadge({ index, field }: { index: number; field: string }) {
    return estimated(index, field)
      ? <span className="ml-2 inline-block rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-amber-900">estimated</span>
      : null;
  }

  function addLine() {
    if (workload.length < 8) setWorkload((current) => [...current, makeLine()]);
  }

  async function fillFromText() {
    setIntakeError("");
    setIntakeNotice("");
    setIntakeLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: intakeText }),
      });
      const payload = await response.json() as
        | { ok: true; lines: Array<Omit<WorkloadLine, "id">> }
        | { ok: false; message?: string };

      if (!payload.ok) {
        setIntakeError(payload.message || "AI intake failed. You can still fill out the form manually.");
        return;
      }

      const next = payload.lines.slice(0, 8).map((line, lineIndex) => makeLine({ ...line, id: `intake-line-${lineIndex}-${Date.now()}` }));
      setWorkload(next);
      setIntakeNotice("Review and edit these values before calculating. Nothing has been calculated yet.");
      setErrors({});
      setStorageNotice("");
    } catch {
      setIntakeError("AI intake could not connect. You can still fill out the form manually.");
    } finally {
      setIntakeLoading(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (calculating) return;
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
    try {
      window.localStorage.setItem(REPORT_KEY, JSON.stringify(result.data));
    } catch {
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
    setIntakeNotice("");
  }

  return (
    <form onSubmit={submit} noValidate>
      <section className="mb-6 rounded-lg border border-stone-300 bg-stone-50 p-4 sm:p-5" aria-labelledby="intake-heading">
        <div className="mb-3">
          <h2 id="intake-heading" className="text-sm font-bold text-stone-950">Describe your workload</h2>
          <p className="mt-1 text-xs text-stone-600">AI can fill the form; it will not calculate anything.</p>
        </div>
        <label className="sr-only" htmlFor="intake-text">Workload description</label>
        <textarea
          id="intake-text"
          rows={5}
          maxLength={1500}
          value={intakeText}
          onChange={(event) => setIntakeText(event.target.value)}
          placeholder="We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
          className="min-h-28 w-full resize-y rounded-md border border-stone-300 bg-white px-3 py-3 text-sm text-stone-950 outline-none transition focus:border-emerald-800 focus:ring-2 focus:ring-emerald-800/25"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <output className="font-mono text-xs text-stone-500" htmlFor="intake-text">{intakeText.length}/1500 characters</output>
          <button type="button" onClick={fillFromText} disabled={intakeLoading || !intakeText.trim()} className="min-h-10 rounded-md border border-emerald-900 px-4 text-sm font-bold text-emerald-950 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-45">
            {intakeLoading ? "Reading description..." : "Fill the form for me"}
          </button>
        </div>
        <p className="mt-2 min-h-5 text-sm text-stone-600" aria-live="polite">{intakeLoading ? "Preparing estimated workload values..." : ""}</p>
        {intakeNotice && <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">{intakeNotice}</p>}
        {intakeError && <p role="alert" className="mt-3 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900">{intakeError}</p>}
      </section>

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
          const availableModels = models.filter((model) => model.provider === line.provider);
          const currentModelExists = availableModels.some((model) => model.id === line.modelId);

          return (
            <fieldset key={line.id} className="min-w-0 border-t border-stone-300 pt-5">
              <legend className="sr-only">Workload line {index + 1}</legend>
              <div className="mb-4 flex items-center justify-between gap-4">
                <h3 className="font-mono text-sm font-semibold text-stone-700">{String(index + 1).padStart(2, "0")} <span className="font-sans">/ workload</span></h3>
                {workload.length > 1 && (
                  <button type="button" onClick={() => setWorkload((current) => current.filter((_, lineIndex) => lineIndex !== index))} className="min-h-9 rounded px-2 text-sm font-medium text-stone-600 underline decoration-stone-400 underline-offset-4 hover:text-red-800">
                    Remove
                  </button>
                )}
              </div>

              <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className={labelClass} htmlFor={`provider-${index}`}>Provider <EstimatedBadge index={index} field="provider" /></label>
                  <select id={`provider-${index}`} className={estimatedClass(index, "provider")} value={line.provider} onChange={(event) => {
                    const provider = event.target.value as Provider;
                    const nextModel = models.find((model) => model.provider === provider);
                    updateLine(index, { provider, modelId: nextModel?.id ?? "" }, "provider");
                    clearInferredField(index, "modelId");
                  }}>
                    {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-1 lg:col-span-2">
                  <label className={labelClass} htmlFor={`model-${index}`}>Model <EstimatedBadge index={index} field="modelId" /></label>
                  <select id={`model-${index}`} className={estimatedClass(index, "modelId")} value={currentModelExists ? line.modelId : ""} onChange={(event) => updateLine(index, { modelId: event.target.value }, "modelId")}>
                    {!currentModelExists && <option value="">Choose a model</option>}
                    {availableModels.map((model) => <option key={model.id} value={model.id}>{model.displayName}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor={`requests-${index}`}>Requests / month <EstimatedBadge index={index} field="requestsPerMonth" /></label>
                  <input id={`requests-${index}`} className={estimatedClass(index, "requestsPerMonth")} type="number" min="0" max="1000000000" step="1" value={line.requestsPerMonth} onChange={(event) => updateNumber(index, "requestsPerMonth", event.target.value)} />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`input-${index}`}>Average input tokens <EstimatedBadge index={index} field="avgInputTokens" /></label>
                  <input id={`input-${index}`} className={estimatedClass(index, "avgInputTokens")} type="number" min="1" max="2000000" step="1" value={line.avgInputTokens} onChange={(event) => updateNumber(index, "avgInputTokens", event.target.value)} />
                  <p className="mt-1 text-xs leading-5 text-stone-500">Estimate prompt, system, and retrieved context tokens.</p>
                </div>
                <div>
                  <label className={labelClass} htmlFor={`output-${index}`}>Average output tokens <EstimatedBadge index={index} field="avgOutputTokens" /></label>
                  <input id={`output-${index}`} className={estimatedClass(index, "avgOutputTokens")} type="number" min="1" max="2000000" step="1" value={line.avgOutputTokens} onChange={(event) => updateNumber(index, "avgOutputTokens", event.target.value)} />
                  <p className="mt-1 text-xs leading-5 text-stone-500">Use the typical generated response length.</p>
                </div>
                <div>
                  <label className={labelClass} htmlFor={`task-${index}`}>Task type <EstimatedBadge index={index} field="taskType" /></label>
                  <select id={`task-${index}`} className={estimatedClass(index, "taskType")} value={line.taskType} onChange={(event) => updateLine(index, { taskType: event.target.value as TaskType }, "taskType")}>{taskTypes.map((task) => <option key={task.id} value={task.id}>{task.label}</option>)}</select>
                </div>
                <div>
                  <label className={labelClass} htmlFor={`quality-${index}`}>Quality requirement <EstimatedBadge index={index} field="quality" /></label>
                  <select id={`quality-${index}`} className={estimatedClass(index, "quality")} value={line.quality} onChange={(event) => updateLine(index, { quality: event.target.value as QualityRequirement }, "quality")}>{qualityOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select>
                </div>
              </div>

              <div className="mt-5 grid gap-5 md:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="text-xs font-semibold text-stone-700" htmlFor={`prefix-${index}`}>Repeated prefix share <EstimatedBadge index={index} field="repeatedPrefixShare" /></label>
                    <output className="font-mono text-sm font-semibold text-stone-950" htmlFor={`prefix-${index}`}>{Math.round(line.repeatedPrefixShare * 100)}%</output>
                  </div>
                  <input id={`prefix-${index}`} type="range" min="0" max="100" step="1" value={Math.round(line.repeatedPrefixShare * 100)} onChange={(event) => updateLine(index, { repeatedPrefixShare: Number(event.target.value) / 100 }, "repeatedPrefixShare")} className={`h-2 w-full cursor-pointer accent-emerald-800 ${estimated(index, "repeatedPrefixShare") ? "ring-2 ring-amber-300" : ""}`} />
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="text-xs font-semibold text-stone-700" htmlFor={`batch-${index}`}>Batchable share <EstimatedBadge index={index} field="batchableShare" /></label>
                    <output className="font-mono text-sm font-semibold text-stone-950" htmlFor={`batch-${index}`}>{Math.round(line.batchableShare * 100)}%</output>
                  </div>
                  <input id={`batch-${index}`} type="range" min="0" max="100" step="1" value={Math.round(line.batchableShare * 100)} onChange={(event) => updateLine(index, { batchableShare: Number(event.target.value) / 100 }, "batchableShare")} className={`h-2 w-full cursor-pointer accent-emerald-800 ${estimated(index, "batchableShare") ? "ring-2 ring-amber-300" : ""}`} />
                  <p className="mt-2 text-xs text-stone-500">Requests that can wait up to 24h.</p>
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-300 pt-5">
        <button type="button" onClick={addLine} disabled={workload.length >= 8} className="min-h-11 rounded-md border border-stone-400 px-4 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45">+ Add workload line <span className="ml-1 font-normal text-stone-500">({workload.length}/8)</span></button>
        <div className="flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row">
          <button type="button" onClick={reset} className="min-h-11 rounded-md px-4 text-sm font-semibold text-stone-600 underline decoration-stone-400 underline-offset-4 hover:text-stone-950">Reset</button>
          <button type="submit" disabled={calculating} className="min-h-12 rounded-md bg-emerald-900 px-6 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">{calculating ? "Saving report..." : "Calculate savings"} <span aria-hidden="true">-&gt;</span></button>
        </div>
      </div>
      {Object.keys(errors).length > 0 && <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900">Some fields need attention. Check the highlighted values above.</p>}
      {storageNotice && <p role="status" className="mt-4 text-sm text-amber-900">{storageNotice}</p>}
    </form>
  );
}