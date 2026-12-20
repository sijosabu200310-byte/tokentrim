"use client";

import { useState } from "react";
import type { WorkloadLine } from "../lib/types";

export default function IntakePanel({
  onApply,
  clearNoticeKey,
}: {
  onApply: (lines: Array<Omit<WorkloadLine, "id">>) => void;
  clearNoticeKey: number;
}) {
  const [intakeText, setIntakeText] = useState("");
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{ key: number; message: string } | null>(null);
  const [intakeError, setIntakeError] = useState("");

  async function fillFromText() {
    setIntakeError("");
    setIntakeNotice(null);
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

      onApply(payload.lines);
      setIntakeNotice({ key: clearNoticeKey, message: "Review and edit these values before calculating. Nothing has been calculated yet." });
    } catch {
      setIntakeError("AI intake could not connect. You can still fill out the form manually.");
    } finally {
      setIntakeLoading(false);
    }
  }

  const visibleNotice = intakeNotice?.key === clearNoticeKey ? intakeNotice.message : "";

  return (
    <section className="glass-surface mb-6 min-h-[320px] rounded-2xl p-4 sm:p-6" aria-labelledby="intake-heading" aria-busy={intakeLoading}>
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
        {intakeLoading
          ? <div aria-hidden="true" className="skeleton-shimmer h-11 w-52 rounded-md" />
          : <button type="button" onClick={fillFromText} disabled={!intakeText.trim()} className="min-h-11 rounded-md border border-emerald-900 px-4 text-sm font-bold text-emerald-950 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-45">Fill the form for me</button>}
      </div>
      <p className="mt-2 min-h-5 text-sm text-stone-600" aria-live="polite">{intakeLoading ? "Preparing estimated workload values..." : ""}</p>
      {visibleNotice && <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">{visibleNotice}</p>}
      {intakeError && <p role="alert" className="mt-3 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900">{intakeError}</p>}
    </section>
  );
}