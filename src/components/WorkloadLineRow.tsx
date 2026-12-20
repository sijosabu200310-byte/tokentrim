"use client";

import { memo } from "react";
import { models } from "../lib/data/models";
import type { Provider, QualityRequirement, TaskType, WorkloadLine } from "../lib/types";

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
const fieldClass = "min-h-11 w-full rounded-md border border-stone-300 bg-white px-3 text-sm text-stone-950 outline-none transition focus-visible:border-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-800/25";
const labelClass = "mb-1.5 block text-xs font-semibold text-stone-700";

interface WorkloadLineRowProps {
  line: WorkloadLine;
  index: number;
  lineCount: number;
  onUpdate: (index: number, patch: Partial<WorkloadLine>, changedField?: string) => void;
  onClearInferredField: (index: number, field: string) => void;
  onValidateLine: (index: number) => void;
  onRemove: (index: number) => void;
}

function WorkloadLineRow({ line, index, lineCount, onUpdate, onClearInferredField, onValidateLine, onRemove }: WorkloadLineRowProps) {
  const isEstimated = (field: string) => line.inferredFields?.includes(field) === true;
  const estimatedClass = (field: string) => isEstimated(field)
    ? `${fieldClass} border-amber-500 ring-2 ring-amber-200`
    : fieldClass;
  const badge = (field: string) => isEstimated(field)
    ? <span className="ml-2 inline-block rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-amber-900">estimated</span>
    : null;
  const availableModels = models.filter((model) => model.provider === line.provider);
  const currentModelExists = availableModels.some((model) => model.id === line.modelId);

  return (
    <fieldset className="min-w-0 border-t border-stone-300 pt-5">
      <legend className="sr-only">Workload line {index + 1}</legend>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h3 className="font-mono text-sm font-semibold text-stone-700">{String(index + 1).padStart(2, "0")} <span className="font-sans">/ workload</span></h3>
        {lineCount > 1 && <button type="button" onClick={() => onRemove(index)} className="min-h-11 rounded px-2 text-sm font-medium text-stone-600 underline decoration-stone-400 underline-offset-4 hover:text-red-800">Remove</button>}
      </div>

      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className={labelClass} htmlFor={`provider-${index}`}>Provider {badge("provider")}</label>
          <select id={`provider-${index}`} className={estimatedClass("provider")} value={line.provider} onBlur={() => onValidateLine(index)} onChange={(event) => {
            const provider = event.target.value as Provider;
            const nextModel = models.find((model) => model.provider === provider);
            onUpdate(index, { provider, modelId: nextModel?.id ?? "" }, "provider");
            onClearInferredField(index, "modelId");
          }}>
            {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
          </select>
        </div>
        <div className="sm:col-span-1 lg:col-span-2">
          <label className={labelClass} htmlFor={`model-${index}`}>Model {badge("modelId")}</label>
          <select id={`model-${index}`} className={estimatedClass("modelId")} value={currentModelExists ? line.modelId : ""} onBlur={() => onValidateLine(index)} onChange={(event) => onUpdate(index, { modelId: event.target.value }, "modelId")}>
            {!currentModelExists && <option value="">Choose a model</option>}
            {availableModels.map((model) => <option key={model.id} value={model.id}>{model.displayName}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor={`requests-${index}`}>Requests / month {badge("requestsPerMonth")}</label>
          <input id={`requests-${index}`} className={estimatedClass("requestsPerMonth")} type="number" min="0" max="1000000000" step="1" value={line.requestsPerMonth} onBlur={() => onValidateLine(index)} onChange={(event) => onUpdate(index, { requestsPerMonth: event.target.value === "" ? 0 : Number(event.target.value) }, "requestsPerMonth")} />
        </div>
        <div>
          <label className={labelClass} htmlFor={`input-${index}`}>Average input tokens {badge("avgInputTokens")}</label>
          <input id={`input-${index}`} className={estimatedClass("avgInputTokens")} type="number" min="1" max="2000000" step="1" value={line.avgInputTokens} onBlur={() => onValidateLine(index)} onChange={(event) => onUpdate(index, { avgInputTokens: event.target.value === "" ? 0 : Number(event.target.value) }, "avgInputTokens")} />
          <p className="mt-1 text-xs leading-5 text-stone-500">Estimate prompt, system, and retrieved context tokens.</p>
        </div>
        <div>
          <label className={labelClass} htmlFor={`output-${index}`}>Average output tokens {badge("avgOutputTokens")}</label>
          <input id={`output-${index}`} className={estimatedClass("avgOutputTokens")} type="number" min="1" max="2000000" step="1" value={line.avgOutputTokens} onBlur={() => onValidateLine(index)} onChange={(event) => onUpdate(index, { avgOutputTokens: event.target.value === "" ? 0 : Number(event.target.value) }, "avgOutputTokens")} />
          <p className="mt-1 text-xs leading-5 text-stone-500">Use the typical generated response length.</p>
        </div>
        <div>
          <label className={labelClass} htmlFor={`task-${index}`}>Task type {badge("taskType")}</label>
          <select id={`task-${index}`} className={estimatedClass("taskType")} value={line.taskType} onBlur={() => onValidateLine(index)} onChange={(event) => onUpdate(index, { taskType: event.target.value as TaskType }, "taskType")}>{taskTypes.map((task) => <option key={task.id} value={task.id}>{task.label}</option>)}</select>
        </div>
        <div>
          <label className={labelClass} htmlFor={`quality-${index}`}>Quality requirement {badge("quality")}</label>
          <select id={`quality-${index}`} className={estimatedClass("quality")} value={line.quality} onBlur={() => onValidateLine(index)} onChange={(event) => onUpdate(index, { quality: event.target.value as QualityRequirement }, "quality")}>{qualityOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select>
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <label className="text-xs font-semibold text-stone-700" htmlFor={`prefix-${index}`}>Repeated prefix share {badge("repeatedPrefixShare")}</label>
            <output className="font-mono text-sm font-semibold text-stone-950" htmlFor={`prefix-${index}`}>{Math.round(line.repeatedPrefixShare * 100)}%</output>
          </div>
          <input id={`prefix-${index}`} type="range" min="0" max="100" step="1" value={Math.round(line.repeatedPrefixShare * 100)} onBlur={() => onValidateLine(index)} onChange={(event) => onUpdate(index, { repeatedPrefixShare: Number(event.target.value) / 100 }, "repeatedPrefixShare")} className={`h-2 w-full cursor-pointer accent-emerald-800 ${isEstimated("repeatedPrefixShare") ? "ring-2 ring-amber-300" : ""}`} />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <label className="text-xs font-semibold text-stone-700" htmlFor={`batch-${index}`}>Batchable share {badge("batchableShare")}</label>
            <output className="font-mono text-sm font-semibold text-stone-950" htmlFor={`batch-${index}`}>{Math.round(line.batchableShare * 100)}%</output>
          </div>
          <input id={`batch-${index}`} type="range" min="0" max="100" step="1" value={Math.round(line.batchableShare * 100)} onBlur={() => onValidateLine(index)} onChange={(event) => onUpdate(index, { batchableShare: Number(event.target.value) / 100 }, "batchableShare")} className={`h-2 w-full cursor-pointer accent-emerald-800 ${isEstimated("batchableShare") ? "ring-2 ring-amber-300" : ""}`} />
          <p className="mt-2 text-xs text-stone-500">Requests that can wait up to 24h.</p>
        </div>
      </div>
    </fieldset>
  );
}

export default memo(WorkloadLineRow);