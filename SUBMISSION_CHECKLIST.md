# Submission Checklist — TokenTrim (Meterline Round 1)

Audited on **2026-12-19** against the repository working tree on `main` (`46e9740` + uncommitted work). Nothing has been fabricated; items requiring personal input, external verification, or production access are explicitly flagged.

## 1. Core Feature Implementation

| Requirement | Status | Notes |
| --- | --- | --- |
| Deterministic LLM cost engine (no double-counting) | **Complete** | `src/lib/engine/calculate.ts`; verified by `tests/engine.test.ts` (10 tests). |
| Multi-line workload form + browser persistence | **Complete** | `src/components/WorkloadForm.tsx`, `WorkloadLineRow.tsx`, `localStorage` validated via Zod. |
| Benchmark-backed quality tiers & catalog | **Complete** | 16 models across 6 providers; `MODEL_TIERS.md`, `src/lib/data/tiers.ts`. |
| Pricing traceability & effective dates | **Complete** | All 16 catalog models verified against official sources (`gpt-oss-120b`/`20b` re-verified live 2026-12-19; `gemini-3.8-flash` switches `2027-01-01`). `kimi-k2-instruct` removed 2026-12-19 — Groq publishes no pricing for it or `kimi-k2-instruct-0905`. |
| Plain-English AI intake + manual fallback | **Complete** | `src/app/api/intake/route.ts`, `IntakePanel.tsx`, strict Zod parsing, unknown-model mapping, clamping, `20s` timeout. |
| Public shareable reports `/r/[id]` | **Complete** | `src/app/r/[id]/page.tsx`, `POST /api/reports`, random 10-char URL-safe IDs, no lead PII exposed. |
| Open Graph image generation | **Complete** | `src/app/r/[id]/opengraph-image.tsx`. |
| Lead capture & optional email delivery | **Complete (local)** | `POST /api/leads`, `save_lead_once` dedupe, honeypot, HTML-escaped email URL, split dev/prod Resend vars, `10s` timeout. Requires production Resend domain verification. |
| Responsive UI & accessibility | **Complete (code-level)** | `aria-live`, `role="status"`, `prefers-reduced-motion`, 44px tap targets (`min-h-11`), semantic forms/labels. Not yet verified with live Lighthouse. |

## 2. Security & Abuse Protection

| Control | Status | Notes |
| --- | --- | --- |
| Supabase RLS enabled, no public policies | **Complete (SQL)** | All 5 tables in `supabase/schema.sql`; RPCs granted to `service_role` only. Must be applied in production. |
| Atomic daily budget reservation & settlement | **Complete (SQL + code)** | `reserve_daily_budget` / `settle_daily_budget` with `$5` hard cap and `300s` stale-reservation recovery (`'expired'` state, deadlock-safe lock order). |
| Unbilled provider error protection | **Complete** | `POST /api/intake` settles `0` on HTTP errors without `usageMetadata`; charges actual `usageMetadata` when reported. |
| Fail-closed behavior on DB failure | **Complete** | `intake`, `leads`, and `reports` return `503` if Supabase is missing/unavailable; manual form + local fallback remain usable. |
| Streaming body-size limits (`413`) | **Complete** | `readJsonBody.ts`: `8 KiB` (`intake`, `leads`), `64 KiB` (`reports`); returns HTTP `413` on overflow, `400` on invalid JSON. |
| Per-request usage-store init | **Complete** | Fixed in `reports/route.ts` to match `intake` and `leads`. |
| Email HTML escaping & HTTPS origin check | **Complete** | `escapeHtml` + `encodeURIComponent` in `leads/route.ts`; `https:` required in production. |
| Secrets hygiene | **Complete** | Server-only keys never prefixed with `NEXT_PUBLIC_`; `.env.local` gitignored. |

## 3. Documentation Deliverables

| File | Status | Notes |
| --- | --- | --- |
| `README.md` | **Complete** | Updated with production config, local verification commands, and docs index. |
| `ARCHITECTURE.md` | **Complete** | Aligned with `1600` max output tokens, atomic reservation RPCs, and fail-closed Supabase behavior. |
| `ABUSE_PROTECTION.md` | **Complete** | Updated to match current implementation. |
| `TESTS.md` | **Complete** | Updated with all 12 test files / 64 passing tests. |
| `PRICING_SOURCES.md` | **Complete** | Re-verified Groq `gpt-oss-120b`/`20b`; `kimi-k2-instruct` removed from catalog after pricing proved unverifiable. |
| `MODEL_TIERS.md` | **Complete** | Duplicate `## Pricing Review` removed; aligned with `PRICING_SOURCES.md`. |
| `PROMPTS.md` | **Requires user input** | Spec updated to match code; `"What I tried that did not work"` marked `[USER INPUT REQUIRED]`. |
| `BUILD_LOG.md` | **Requires user input** | 4 completed workdays documented from Git + working tree; Days 5–6 labelled `[PLANNED]`. Exact hours and personal blockers marked `[USER INPUT REQUIRED]`. |
| `RETRO.md` | **Requires user input** | Technical facts updated; personal anecdotes, AI tool example, and 1–10 self-ratings marked `[USER INPUT REQUIRED]`. |
| `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md` | **Complete (drafted)** | Present and internally labelled where assumptions are unvalidated. |
| `CUSTOMER_CONVERSATIONS.md` | **Requires user input** | Created with the 3 exploratory conversations (Neu, Faslu, Technical Co-founder). None is currently a verified qualifying paid-API interview; missing details and discussion points are marked `[USER INPUT REQUIRED]`. |

## 4. Automated Verification (2026-12-19)

| Check | Result |
| --- | --- |
| `npm test` | **PASS** — 12 test files, 65 tests passed |
| `npm run lint` | **PASS** — 0 errors (benign Browserslist warning from parent `/Users/Zhuanz1/package.json`) |
| `npm run typecheck` | **PASS** — 0 errors |
| `npm run build` | **PASS** — Next.js 16.5.2 Turbopack production build succeeded (8/8 static pages) |

## 5. Git Activity Across Distinct Calendar Days

Committed history (verified via `git log`):
- **2026-12-16:** 7 commits (`cb7f6b7` → `06c6de9`)
- **2026-12-17:** 3 commits (`ff4f08d` → `4731f25`)
- **2026-12-18:** 1 commit (`46e9740`) + uncommitted hardening/UI/docs work
- **2026-12-19:** Uncommitted final hardening, stale-reservation recovery, Groq verification, tests, and doc audit

**Assignment requirement check (5 distinct calendar days within 6-day window):** **Not yet met.** There are **3 distinct committed calendar days** (`2026-12-16`, `2026-12-17`, `2026-12-18`). Committing today's work brings that to **4 distinct days** — **1 day short of 5**. Do **not** backdate commits; record genuine work on a 5th calendar day (e.g., `2026-12-20`) if submitting under this window.

## 6. External / Unverifiable Assignment Items

- **Original assignment PDF:** **Not present in the repository.** Checklist reflects requirements supplied in the user prompt and repository documentation.
- **Customer interviews:** **Exploratory only.** `CUSTOMER_CONVERSATIONS.md` documents 3 conversations (Neu, Faslu, Technical Co-founder); none is verified as a qualifying paid-LLM-API interview (Faslu uses a family subscription; Neu's and the co-founder's payment status/spend are unverified).
- **Lighthouse scores:** **Not measured yet.** Requires running Lighthouse against the deployed production URL (or local production server `npm run start`).
- **Deployment status:** **Not yet deployed / not verified in this session.** No production URL or Vercel config exists in the repository.
- **Groq `kimi-k2-instruct` pricing:** Unverifiable — resolved by removal. Neither `kimi-k2-instruct` nor `kimi-k2-instruct-0905` shows a pricing card on `console.groq.com`, and neither appears on the supported-models page (re-checked 2026-12-19). The model was removed from `models.ts` so the engine never uses unsupported prices; it can be re-added if Groq publishes official pricing.

## 7. Production Deployment Checklist

- [ ] Apply updated `supabase/schema.sql` in Production Supabase SQL Editor (creates/migrates `usage_reservations`, `'expired'` constraint, index, drops old 4-arg `reserve_daily_budget`, installs 5-arg RPC + `settle_daily_budget` + `save_lead_once`, grants `service_role` only).
- [ ] Verify sending domain DNS records in Resend (`RESEND_FROM_PRODUCTION`).
- [ ] Configure Vercel Production environment variables (scoped to Production):
  - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
  - `GEMINI_API_KEY`, `INTAKE_MODEL`, `INTAKE_THINKING_BUDGET=0`
  - `DAILY_LLM_BUDGET_USD` (`0`–`5`), `INTAKE_MAX_INPUT_CHARS=1500`, `INTAKE_RATE_LIMIT_PER_HOUR=5`
  - `NEXT_PUBLIC_SITE_URL` (`https://` canonical origin)
  - `RESEND_API_KEY_PRODUCTION`, `RESEND_FROM_PRODUCTION`
  - Keep `RESEND_API_KEY_DEVELOPMENT` / `RESEND_FROM_DEVELOPMENT` in Development/Preview only.
- [ ] Review `git diff`, commit on `main`, push to trigger CI + Vercel deployment.
- [ ] Smoke-test production:
  - Manual workload calculation on `/` → `/results`
  - `POST /api/intake` (valid description, rate-limit behavior, `>8 KiB` returns `413`)
  - `POST /api/reports` + `/r/[id]` + `/r/[id]/opengraph-image`
  - `POST /api/leads` (lead save, duplicate dedupe, email delivery, `>8 KiB` returns `413`)
  - Run Lighthouse against production URL and record real scores.
