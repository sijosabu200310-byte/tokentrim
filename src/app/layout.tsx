import type { Metadata } from "next";
import Link from "next/link";
import { DM_Mono, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dm-mono", display: "swap" });

export const metadata: Metadata = {
  title: "TokenTrim | LLM Cost Optimizer",
  description: "Estimate LLM API costs and find practical savings across your workload.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${manrope.variable} ${dmMono.variable}`}>
      <body className="flex min-h-screen flex-col bg-[#faf9f5] text-stone-950 antialiased">
        <header className="glass-surface sticky top-0 z-30 border-b border-stone-300/70">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
            <Link href="/" className="inline-flex min-h-11 items-center gap-3 rounded-sm font-semibold text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800" aria-label="TokenTrim">
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-sm bg-emerald-900 font-mono text-sm font-medium text-white">T/</span>
              <span className="text-base">TokenTrim</span>
            </Link>
            <span className="font-mono text-xs text-stone-500">COST ESTIMATOR / 2026</span>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t border-stone-300">
          <div className="mx-auto max-w-6xl px-5 py-5 text-xs text-stone-600 sm:px-8">Prices checked 2026-12-18. See PRICING_SOURCES.md.</div>
        </footer>
      </body>
    </html>
  );
}