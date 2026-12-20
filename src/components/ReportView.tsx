"use client";

import { useState } from "react";
import { models } from "../lib/data/models";
import { formatCurrency } from "../lib/formatCurrency";
import { getReportSaveMessage } from "../lib/reportSaveMessage";
import { useCountUp } from "../lib/useCountUp";
import type { LeverName, WorkloadCalculation } from "../lib/engine/calculate";
import type { Workload } from "../lib/types";

const leverLabels: Record<LeverName, string> = {
  downgrade: "Model selection",
  routing: "Request routing",
  caching: "Prompt caching",
  batch: "Batch processing",
  committed: "Committed capacity",
};

function modelName(modelId: string): string {
  return models.find((model) => model.id === modelId)?.displayName ?? modelId;
}

export default function ReportView({ report, reportId, workload }: { report: WorkloadCalculation; reportId?: string; workload?: Workload }) {
  const [notice, setNotice] = useState("");
  const [submittingKind, setSubmittingKind] = useState<"report" | "price_alert" | "call" | "">("");
  const [showCallForm, setShowCallForm] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const maxLeverSaving = Math.max(...Object.values(report.perLeverTotals), 0);
  const currentMonthly = useCountUp(report.currentMonthly);
  const optimisedMonthly = useCountUp(report.optimisedMonthly);
  const annualSavings = useCountUp(report.annualSavings);

  async function submitLead(event: React.FormEvent<HTMLFormElement>, kind: "report" | "price_alert" | "call") {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setSubmittingKind(kind);
    setNotice("");

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: values.get("email"),
          company: values.get("company") || undefined,
          role: values.get("role") || undefined,
          spend_band: values.get("spend_band") || undefined,
          website: values.get("website") || "",
          kind,
          ...(reportId ? { report_id: reportId } : {}),
        }),
      });
      const result = await response.json() as { ok?: boolean; emailSent?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setNotice(result.error || "We could not save your details. Please try again.");
        return;
      }

      if (reportId) setShareUrl(new URL(`/r/${reportId}`, window.location.origin).toString());
      setNotice(kind === "report" ? getReportSaveMessage(result.emailSent === true) : "Thanks, your details are saved.");
      form.reset();
    } catch {
      setNotice("We could not connect. Please try again.");
    } finally {
      setSubmittingKind("");
    }
  }

  async function copyShareLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setNotice("Share link copied.");
    } catch {
      setNotice("Copy was unavailable. Select the share link to copy it.");
    }
  }

  const honeypot = <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[10000px] h-px w-px" />;

  return (
    <div className="space-y-12">
      <section className="animate-enter" aria-labelledby="report-title">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-emerald-900">Monthly estimate / USD</p>
        <h1 id="report-title" className="mt-3 text-3xl font-semibold leading-tight text-stone-950 sm:text-4xl">Your workload, trimmed to size.</h1>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="glass-surface animate-enter rounded-2xl p-5 sm:p-6" style={{ animationDelay: "60ms" }}>
            <p className="text-sm font-medium text-stone-700">Current spend</p>
            <output aria-label={formatCurrency(report.currentMonthly)} className="mt-3 block font-mono text-2xl font-semibold tabular-nums text-stone-950 sm:text-3xl">{formatCurrency(currentMonthly)}</output>
            <p className="mt-1 text-xs text-stone-500">per month</p>
          </div>
          <div className="glass-surface animate-enter rounded-2xl p-5 sm:p-6" style={{ animationDelay: "120ms" }}>
            <p className="text-sm font-medium text-stone-700">Optimised spend</p>
            <output aria-label={formatCurrency(report.optimisedMonthly)} className="mt-3 block font-mono text-2xl font-semibold tabular-nums text-emerald-900 sm:text-3xl">{formatCurrency(optimisedMonthly)}</output>
            <p className="mt-1 text-xs text-stone-500">per month, estimated</p>
          </div>
          <div className="glass-surface animate-enter rounded-2xl p-5 sm:p-6" style={{ animationDelay: "180ms" }}>
            <p className="text-sm font-semibold text-emerald-950">Annual savings</p>
            <output aria-label={formatCurrency(report.annualSavings)} className="mt-3 block font-mono text-4xl font-bold tabular-nums text-emerald-800 sm:text-5xl">{formatCurrency(annualSavings)}</output>
            <p className="mt-1 text-xs text-emerald-950/75">at this monthly run rate</p>
          </div>
        </div>
      </section>

      <section className="animate-enter" style={{ animationDelay: "120ms" }} aria-labelledby="lines-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-stone-300 pb-3">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-stone-500">By workload</p>
            <h2 id="lines-title" className="mt-1 text-xl font-semibold text-stone-950">Where the savings come from</h2>
          </div>
          <p className="text-sm text-stone-600">{report.lines.length} {report.lines.length === 1 ? "line" : "lines"} analysed</p>
        </div>
        <div className="divide-y divide-stone-300">
          {report.lines.map((line, index) => {
            const savings = Math.max(0, line.currentCost - line.finalCost);

            return (
              <article key={`${line.currentModelId}-${index}`} className="animate-enter py-6 first:pt-2" style={{ animationDelay: `${index * 60}ms` }}>
                <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                  <div>
                    <p className="font-mono text-xs font-bold uppercase tracking-widest text-stone-500">Workload {String(index + 1).padStart(2, "0")}</p>
                    <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-stone-500">Current model</p>
                        <p className="mt-1 break-words text-sm font-semibold text-stone-900">{modelName(line.currentModelId)}</p>
                        <p className="mt-1 font-mono text-sm tabular-nums text-stone-700">{formatCurrency(line.currentCost)}<span className="font-sans text-xs text-stone-500"> / mo</span></p>
                      </div>
                      <span aria-hidden="true" className="text-lg text-emerald-900">-&gt;</span>
                      <div className="min-w-0">
                        <p className="text-xs text-stone-500">Recommended model</p>
                        <p className="mt-1 break-words text-sm font-semibold text-emerald-900">{modelName(line.recommendedModelId)}</p>
                        <p className="mt-1 font-mono text-sm tabular-nums text-stone-700">{formatCurrency(line.finalCost)}<span className="font-sans text-xs text-stone-500"> / mo</span></p>
                      </div>
                    </div>
                    {workload?.[index] && <p className="mt-3 font-mono text-xs tabular-nums text-stone-600">{workload[index].requestsPerMonth.toLocaleString()} requests/mo · {workload[index].avgInputTokens.toLocaleString()} input tokens · {workload[index].avgOutputTokens.toLocaleString()} output tokens</p>}
                    <p className="mt-4 border-l-2 border-emerald-800 pl-3 text-sm leading-6 text-stone-700">{line.reason}</p>
                    <p className="mt-3 text-sm font-semibold text-emerald-900">Estimated savings: {formatCurrency(savings)} / month</p>
                  </div>

                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-stone-900">Top 3 options</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[400px] border-collapse text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="border-y border-stone-300 text-stone-600">
                            <th scope="col" className="py-2 pr-3 font-semibold">Model</th>
                            <th scope="col" className="py-2 pr-3 text-right font-semibold">Monthly</th>
                            <th scope="col" className="py-2 pr-3 text-center font-semibold">Tier</th>
                            <th scope="col" className="py-2 font-semibold">Trade-off</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {line.top3.map((option) => (
                            <tr key={option.modelId}>
                              <th scope="row" className="py-2.5 pr-3 font-medium text-stone-900">{modelName(option.modelId)}</th>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono tabular-nums text-stone-800">{formatCurrency(option.monthlyCost)}</td>
                              <td className="py-2.5 pr-3 text-center font-mono text-stone-700">{option.tierLevel}</td>
                              <td className="max-w-40 py-2.5 text-stone-600">{option.tradeOffText}</td>
                            </tr>
                          ))}
                          {line.top3.length === 0 && <tr><td colSpan={4} className="py-4 text-stone-600">No comparable options found.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="animate-enter" style={{ animationDelay: "180ms" }} aria-labelledby="levers-title">
        <div className="mb-5 border-b border-stone-300 pb-3">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-stone-500">Savings breakdown</p>
          <h2 id="levers-title" className="mt-1 text-xl font-semibold text-stone-950">Contribution by lever</h2>
        </div>
        <div className="space-y-4" aria-hidden="true">
          {(Object.keys(leverLabels) as LeverName[]).map((lever) => {
            const amount = report.perLeverTotals[lever];
            const width = maxLeverSaving > 0 ? (amount / maxLeverSaving) * 100 : 0;
            return (
              <div key={lever} className="grid grid-cols-[minmax(7.5rem,0.8fr)_minmax(5rem,2fr)_auto] items-center gap-3 sm:grid-cols-[12rem_minmax(8rem,1fr)_8rem]">
                <span className="text-xs font-medium text-stone-700 sm:text-sm">{leverLabels[lever]}</span>
                <div className="h-3 overflow-hidden rounded-sm bg-stone-200">
                  <div className="lever-bar h-full rounded-sm bg-emerald-800" style={{ width: `${width}%`, animationDelay: "120ms" }} />
                </div>
                <span className="text-right font-mono text-xs tabular-nums text-stone-800 sm:text-sm">{formatCurrency(amount)}</span>
              </div>
            );
          })}
        </div>
        <table className="sr-only">
          <caption>Estimated savings contribution by lever</caption>
          <thead><tr><th scope="col">Lever</th><th scope="col">Monthly savings</th></tr></thead>
          <tbody>{(Object.keys(leverLabels) as LeverName[]).map((lever) => <tr key={lever}><th scope="row">{leverLabels[lever]}</th><td>{formatCurrency(report.perLeverTotals[lever])}</td></tr>)}</tbody>
        </table>
      </section>

      <section className="animate-enter border-t border-stone-300 pt-6" style={{ animationDelay: "240ms" }} aria-labelledby="method-title">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-stone-500">Assumptions</p>
        <h2 id="method-title" className="mt-1 text-xl font-semibold text-stone-950">How we calculated this</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-stone-700">Savings are applied in this order: model selection, request routing, prompt caching, batch processing, then committed capacity. Each step uses the previous step&apos;s estimated cost and cannot increase it. Committed capacity assumes a flat 20% discount on list price; actual terms vary by provider and contract.</p>
      </section>

      {report.verdict === "high" && (
        <section className="animate-enter rounded-2xl border border-emerald-950 bg-emerald-950 p-6 text-white sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8" style={{ animationDelay: "300ms" }} aria-labelledby="meterline-title">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#c8ee8b]">Savings opportunity</p>
            <h2 id="meterline-title" className="mt-2 text-2xl font-semibold">Capture more of this with committed capacity</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-stone-200">Your estimated savings are substantial. Meterline can help assess commitment options for your stack.</p>
          </div>
          <div className="mt-5 shrink-0 sm:mt-0">
            <button type="button" onClick={() => setShowCallForm((visible) => !visible)} className="min-h-11 rounded-md bg-[#d2f19e] px-5 text-sm font-bold text-emerald-950 transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Talk to Meterline</button>
          </div>
          {showCallForm && <form className="mt-5 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end" onSubmit={(event) => submitLead(event, "call")}>
            <div><label className="mb-1 block text-xs font-semibold text-white" htmlFor="call-email">Work email</label><input id="call-email" name="email" type="email" required maxLength={254} placeholder="you@company.com" className="min-h-11 w-full rounded-md border border-stone-500 bg-white px-3 text-sm text-stone-950" /></div>
            {honeypot}
            <button type="submit" disabled={submittingKind === "call"} className="min-h-11 rounded-md border border-[#d2f19e] px-4 text-sm font-semibold text-white disabled:opacity-50">{submittingKind === "call" ? "Sending..." : "Request a call"}</button>
          </form>}
        </section>
      )}

      {report.verdict === "efficient" && (
        <section className="animate-enter grid gap-6 rounded-2xl border border-stone-300 bg-white/80 p-6 md:grid-cols-2 md:gap-10" style={{ animationDelay: "300ms" }} aria-labelledby="efficient-title">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-emerald-900">Already running lean</p>
            <h2 id="efficient-title" className="mt-2 text-2xl font-semibold text-stone-950">This setup is already efficient.</h2>
            <p className="mt-2 text-sm leading-6 text-stone-700">The estimate does not show meaningful savings at the current usage and pricing. We won&apos;t invent savings that aren&apos;t there.</p>
          </div>
          <div>
            <h3 className="text-base font-semibold text-stone-950">Tell me when prices drop for my stack</h3>
            <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => submitLead(event, "price_alert")}>
              <label className="sr-only" htmlFor="price-alert-email">Email address for price alerts</label>
              <input id="price-alert-email" name="email" type="email" required maxLength={254} placeholder="you@company.com" className="min-h-11 min-w-0 flex-1 rounded-md border border-stone-400 bg-white px-3 text-sm text-stone-950 outline-none placeholder:text-stone-500 focus-visible:border-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-800/25" />
              {honeypot}
              <button type="submit" disabled={submittingKind === "price_alert"} className="min-h-11 rounded-md border border-stone-800 px-4 text-sm font-semibold text-stone-900 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-50">{submittingKind === "price_alert" ? "Saving..." : "Notify me"}</button>
            </form>
          </div>
        </section>
      )}

      <section className="animate-enter grid gap-5 border-t border-stone-300 pt-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:items-end" style={{ animationDelay: "360ms" }} aria-labelledby="save-report-title">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-stone-500">Keep a copy</p>
          <h2 id="save-report-title" className="mt-1 text-xl font-semibold text-stone-950">Save this report</h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">We will email a link to this report. Your email and company details are not shown on the public report.</p>
        </div>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => submitLead(event, "report")}>
          <label className="sr-only" htmlFor="save-report-email">Email address to save the report</label>
          <input id="save-report-email" name="email" type="email" required maxLength={254} placeholder="you@company.com" className="min-h-11 min-w-0 rounded-md border border-stone-400 bg-white px-3 text-sm text-stone-950 outline-none placeholder:text-stone-500 focus-visible:border-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-800/25 sm:col-span-2" />
          <input name="company" maxLength={120} placeholder="Company (optional)" aria-label="Company, optional" className="min-h-11 min-w-0 rounded-md border border-stone-400 bg-white px-3 text-sm text-stone-950 placeholder:text-stone-500" />
          <input name="role" maxLength={100} placeholder="Role (optional)" aria-label="Role, optional" className="min-h-11 min-w-0 rounded-md border border-stone-400 bg-white px-3 text-sm text-stone-950 placeholder:text-stone-500" />
          <select name="spend_band" defaultValue="" aria-label="Monthly spend, optional" className="min-h-11 rounded-md border border-stone-400 bg-white px-3 text-sm text-stone-800">
            <option value="">Monthly spend (optional)</option><option value="&lt;$1k">&lt;$1k</option><option value="$1k-$10k">$1k-$10k</option><option value="$10k-$50k">$10k-$50k</option><option value="$50k+">$50k+</option>
          </select>
          {honeypot}
          <button type="submit" disabled={submittingKind === "report"} aria-busy={submittingKind === "report"} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white hover:bg-stone-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-50">
            {submittingKind === "report" && <span className="button-spinner" aria-hidden="true" />}
            {submittingKind === "report" ? "Saving..." : "Email report"}
          </button>
        </form>
      </section>

      <p role="status" className={notice ? "text-sm text-stone-700" : "sr-only"} aria-live="polite">
        {submittingKind ? submittingKind === "report" ? "Sending report email..." : submittingKind === "price_alert" ? "Saving price alert..." : "Sending call request..." : notice}
      </p>
      {shareUrl && <div className="flex flex-wrap items-center gap-3 border-t border-stone-300 pt-4">
        <label className="sr-only" htmlFor="share-report-url">Shareable report link</label>
        <input id="share-report-url" readOnly value={shareUrl} className="min-h-10 min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-3 text-sm text-stone-700" />
        <button type="button" onClick={copyShareLink} className="min-h-10 rounded-md border border-stone-500 px-3 text-sm font-semibold text-stone-900">Copy</button>
        <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent("My LLM cost savings estimate")}&url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer" className="min-h-10 inline-flex items-center text-sm font-semibold text-emerald-900 underline underline-offset-4">Share on X</a>
      </div>}
    </div>
  );
}