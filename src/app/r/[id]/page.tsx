import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReportView from "../../../components/ReportView";
import { getReportWorkload } from "../../../lib/db/supabase";
import { buildPublicReportViewModel, buildReportTitle } from "../../../lib/reports/publicReport";

type PageProps = { params: Promise<{ id: string }> };

async function loadViewModel(id: string) {
  const workload = await getReportWorkload(id);
  return workload ? buildPublicReportViewModel(workload) : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  let viewModel: Awaited<ReturnType<typeof loadViewModel>> = null;
  try {
    viewModel = await loadViewModel(id);
  } catch {
    viewModel = null;
  }
  const reportTitle = viewModel ? buildReportTitle(viewModel.report.annualSavings) : "LLM cost savings report | TokenTrim";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
  const reportUrl = new URL(`/r/${id}`, siteUrl);
  const imageUrl = new URL(`/r/${id}/opengraph-image`, siteUrl);
  const description = viewModel
    ? `Compare ${viewModel.report.currentMonthly.toFixed(2)} current monthly spend with ${viewModel.report.optimisedMonthly.toFixed(2)} optimised spend.`
    : "A private workload estimate from TokenTrim.";

  return {
    metadataBase: new URL(siteUrl),
    title: reportTitle,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: "website", url: reportUrl, title: reportTitle, description, images: [{ url: imageUrl, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: reportTitle, description, images: [imageUrl] },
  };
}

export default async function PublicReportPage({ params }: PageProps) {
  const { id } = await params;
  const viewModel = await loadViewModel(id);
  if (!viewModel) notFound();

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
      <ReportView report={viewModel.report} reportId={id} workload={viewModel.workload} />
    </main>
  );
}