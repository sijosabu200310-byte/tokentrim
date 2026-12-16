"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { models } from "../lib/data/models";
import { calculateWorkload } from "../lib/engine/calculate";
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

  function updateLine(index: number, patch: Partial<WorkloadLine>) {
    setWorkload((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)));
  }

  function updateNumber(index: number, field: "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens", value: string) {
    updateLine(index, { [field]: value === "" ? 0 : Number(value) });
  }

  function addLine() {
    if (workload.length < 8) setWorkload((current) => [...current, makeLine()]);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    calculateWorkload(result.data);
    try {
      window.localStorage.setItem(REPORT_KEY, JSON.stringify(result.data));
    } catch {
      setStorageNotice("Browser storage is unavailable. Allow local storage to calculate a report.");
      return;
    }
    router.push("/results");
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
  }

  function errorFor(index: number, field: string) {
    return errors[`${index}.${field}`];
  }

  return (
    <form onSubmit={submit} noValidate>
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
                  <button type="button" onClick={() => setWorkload((current) => current.filter((_, lineIndex) => lineIndex !== index))} className="min-h-9 rounded px-2 text-sm font-medium text-stone-600 underline decoration-stone-400 underline-offset-4 hover:text-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">
                    Remove
                  </button>
                )}
              </div>

              <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className={labelClass} htmlFor={`provider-${index}`}>Provider</label>
                  <select id={`provider-${index}`} className={fieldClass} value={line.provider} onChange={(event) => {
                    const provider = event.target.value as Provider;
                    const nextModel = models.find((model) => model.provider === provider);
                    updateLine(index, { provider, modelId: nextModel?.id ?? "" });
                  }}>
                    {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-1 lg:col-span-2">
                  <label className={labelClass} htmlFor={`model-${index}`}>Model</label>
                  <select id={`model-${index}`} className={fieldClass} value={currentModelExists ? line.modelId : ""} onChange={(event) => updateLine(index, { modelId: event.target.value })} aria-invalid={Boolean(errorFor(index, "modelId"))} aria-describedby={errorFor(index, "modelId") ? `model-error-${index}` : undefined}>
                    {!currentModelExists && <option value="">Choose a model</option>}
                    {availableModels.map((model) => <option key={model.id} value={model.id}>{model.displayName}</option>)}
                  </select>
                  {errorFor(index, "modelId") && <p id={`model-error-${index}`} className="mt-1 text-xs font-medium text-red-800">{errorFor(index, "modelId")}</p>}
                </div>
                <div>
                  <label className={labelClass} htmlFor={`requests-${index}`}>Requests / month</label>
                  <input id={`requests-${index}`} className={fieldClass} type="number" min="0" max="1000000000" step="1" value={line.requestsPerMonth} onChange={(event) => updateNumber(index, "requestsPerMonth", event.target.value)} aria-invalid={Boolean(errorFor(index, "requestsPerMonth"))} aria-describedby={errorFor(index, "requestsPerMonth") ? `requests-error-${index}` : undefined} />
                  {errorFor(index, "requestsPerMonth") && <p id={`requests-error-${index}`} className="mt-1 text-xs font-medium text-red-800">{errorFor(index, "requestsPerMonth")}</p>}
                </div>
                <div>
                  <label className={labelClass} htmlFor={`input-${index}`}>Average input tokens</label>
                  <input id={`input-${index}`} className={fieldClass} type="number" min="1" max="2000000" step="1" value={line.avgInputTokens} onChange={(event) => updateNumber(index, "avgInputTokens", event.target.value)} aria-invalid={Boolean(errorFor(index, "avgInputTokens"))} aria-describedby={`input-help-${index}${errorFor(index, "avgInputTokens") ? ` input-error-${index}` : ""}`} />
                  <p id={`input-help-${index}`} className="mt-1 text-xs leading-5 text-stone-500">Estimate prompt, system, and retrieved context tokens.</p>
                  {errorFor(index, "avgInputTokens") && <p id={`input-error-${index}`} className="mt-1 text-xs font-medium text-red-800">{errorFor(index, "avgInputTokens")}</p>}
                </div>
                <div>
                  <label className={labelClass} htmlFor={`output-${index}`}>Average output tokens</label>
                  <input id={`output-${index}`} className={fieldClass} type="number" min="1" max="2000000" step="1" value={line.avgOutputTokens} onChange={(event) => updateNumber(index, "avgOutputTokens", event.target.value)} aria-invalid={Boolean(errorFor(index, "avgOutputTokens"))} aria-describedby={`output-help-${index}${errorFor(index, "avgOutputTokens") ? ` output-error-${index}` : ""}`} />
                  <p id={`output-help-${index}`} className="mt-1 text-xs leading-5 text-stone-500">Use the typical generated response length.</p>
                  {errorFor(index, "avgOutputTokens") && <p id={`output-error-${index}`} className="mt-1 text-xs font-medium text-red-800">{errorFor(index, "avgOutputTokens")}</p>}
                </div>
                <div>
                  <label className={labelClass} htmlFor={`task-${index}`}>Task type</label>
                  <select id={`task-${index}`} className={fieldClass} value={line.taskType} onChange={(event) => updateLine(index, { taskType: event.target.value as TaskType })}>
                    {taskTypes.map((task) => <option key={task.id} value={task.id}>{task.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor={`quality-${index}`}>Quality requirement</label>
                  <select id={`quality-${index}`} className={fieldClass} value={line.quality} onChange={(event) => updateLine(index, { quality: event.target.value as QualityRequirement })}>
                    {qualityOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                </div>
              </div>

              <div className="mt-5 grid gap-5 md:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="text-xs font-semibold text-stone-700" htmlFor={`prefix-${index}`}>Repeated prefix share</label>
                    <output className="font-mono text-sm font-semibold text-stone-950" htmlFor={`prefix-${index}`}>{Math.round(line.repeatedPrefixShare * 100)}%</output>
                  </div>
                  <input id={`prefix-${index}`} type="range" min="0" max="100" step="1" value={Math.round(line.repeatedPrefixShare * 100)} onChange={(event) => updateLine(index, { repeatedPrefixShare: Number(event.target.value) / 100 })} className="h-2 w-full cursor-pointer accent-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800" />
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="text-xs font-semibold text-stone-700" htmlFor={`batch-${index}`}>Batchable share</label>
                    <output className="font-mono text-sm font-semibold text-stone-950" htmlFor={`batch-${index}`}>{Math.round(line.batchableShare * 100)}%</output>
                  </div>
                  <input id={`batch-${index}`} type="range" min="0" max="100" step="1" value={Math.round(line.batchableShare * 100)} onChange={(event) => updateLine(index, { batchableShare: Number(event.target.value) / 100 })} className="h-2 w-full cursor-pointer accent-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800" />
                  <p className="mt-2 text-xs text-stone-500">Requests that can wait up to 24h.</p>
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-300 pt-5">
        <button type="button" onClick={addLine} disabled={workload.length >= 8} className="min-h-11 rounded-md border border-stone-400 px-4 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">
          + Add workload line <span className="ml-1 font-normal text-stone-500">({workload.length}/8)</span>
        </button>
        <div className="flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row">
          <button type="button" onClick={reset} className="min-h-11 rounded-md px-4 text-sm font-semibold text-stone-600 underline decoration-stone-400 underline-offset-4 hover:text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">Reset</button>
          <button type="submit" className="min-h-12 rounded-md bg-emerald-900 px-6 text-sm font-bold text-white transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">Calculate savings <span aria-hidden="true">-&gt;</span></button>
        </div>
      </div>
      {Object.keys(errors).length > 0 && <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900">Some fields need attention. Check the highlighted values above.</p>}
      {storageNotice && <p role="status" className="mt-4 text-sm text-amber-900">{storageNotice}</p>}
    </form>
  );
}