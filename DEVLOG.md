# Dev Log

Chronological developer log for TokenTrim. Entries are derived from actual Git history and the verified working tree; see `BUILD_LOG.md` for the daily hours/shipped/learned format.

## 2026-12-16 — Foundation

- `cb7f6b7` — Initial commit.
- `4e8a306` — `docs: add project context for AI tools` (`PROJECT_CONTEXT.md`).
- `5fe3cf6` — `chore: scaffold Next.js 16 project with types and zod schemas` — Next.js 16 / React 19 / TypeScript strict / Tailwind, folder structure, `WorkloadLine`/`ModelInfo` types, Zod schemas, npm scripts, `.env.example`.
- `fac099b` — `feat: add deterministic cost engine with lever ordering and tests` — `src/lib/engine/calculate.ts` computes baseline cost and applies ordered levers (model swap, caching, batching, prompt reduction) with regression tests.
- `9ad13d2` — `feat: add verified model prices and PRICING_SOURCES.md` — initial 17-model catalog across OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq; every price traced to an official pricing page.
- `3846a05` — `feat: add benchmark-backed quality tiers and MODEL_TIERS.md` — task-type quality tiers mapped to Artificial Analysis Intelligence Index scores.
- `06c6de9` — `feat: add workload form, persistence and results page` — manual multi-line workload form, `localStorage` persistence, results page with savings breakdown.

## 2026-12-17 — AI intake, sharing, CI

- `ff4f08d` — `feat: add schema-validated plain-English intake with fallback and limits` — `POST /api/intake` calls Gemini with a constrained JSON system prompt; Zod validates output; unknown model IDs are mapped or rejected; 20s timeout; manual form remains the fallback.
- `f88150f` — `feat: add supabase storage, shareable reports, og image and lead capture` — `POST /api/reports` persists workloads, `/r/[id]` public report pages with Open Graph images, `POST /api/leads` with honeypot and Resend email delivery.
- `4731f25` — `ci: add lint, typecheck, test and build workflow` — GitHub Actions runs `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` on every push/PR.

## 2026-12-18 — UI polish and security/accounting hardening (working tree)

Committed:

- `46e9740` — `ci: add lint, typecheck, test and build workflow` (workflow refinement).

Uncommitted working-tree changes (verified 2026-12-19/20):

- UI: dynamically loaded `IntakePanel`, multi-line enter/exit transitions, `useCountUp` animations, larger mobile tap targets.
- API hardening: streaming body-size limits (`readJsonBody.ts`, HTTP 413), strict intake request validation, split `RESEND_API_KEY_DEVELOPMENT`/`RESEND_API_KEY_PRODUCTION`, HTTPS enforcement in production.
- Abuse protection: `save_lead_once` advisory-lock dedup, atomic `reserve_daily_budget`/`settle_daily_budget` RPCs, fail-closed 503 when Supabase is unconfigured.
- Pricing audit: effective-date schedule for `gemini-3.8-flash` (price switch on `2027-01-01`).
- Docs drafted: `ARCHITECTURE.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md`, `BUILD_LOG.md`, `RETRO.md`.

## 2026-12-19 — Accounting recovery, pricing verification, docs sync (working tree)

- Stale-reservation recovery: 300s TTL, `'expired'` state, idempotent migration, consistent `usage_daily` → `usage_reservations` lock order, late-settlement accounting (`supabase/schema.sql`, `src/lib/usage/store.ts`, `src/lib/db/supabase.ts`).
- Route fixes: `reports` usage-store creation moved inside `POST`; HTTP 413 for oversized `leads`/`reports` bodies; HTML-escaped emailed report URLs; intake settles `0` on unbilled provider HTTP errors while charging reported `usageMetadata`.
- Prompt cleanup: removed `"choose null?"` fragment; deduplicated `## Pricing Review` in `MODEL_TIERS.md`.
- Pricing verification: re-verified live Groq `gpt-oss-120b` (`$0.33/$0.71`, cached `$0.17`) and `gpt-oss-20b` (`$0.17/$0.36`, cached `$0.09`) against `console.groq.com`; removed `kimi-k2-instruct` from the catalog after confirming Groq publishes no pricing card for it or `kimi-k2-instruct-0905`.
- Regression tests added (`reports-route.test.ts` plus new cases across 5 test files); docs synchronized (`TESTS.md`, `PROMPTS.md`, `ABUSE_PROTECTION.md`, `ARCHITECTURE.md`, `README.md`, `RETRO.md`, `SUBMISSION_CHECKLIST.md`).
- Verified: `npm test` (12 files, 65 tests), `npm run lint`, `npm run typecheck`, `npm run build` — all exit 0.

## 2026-12-20 — Rate-limit tuning and submission docs (working tree)

- `POST /api/intake` rate limit: development default raised to 60/hour (`INTAKE_RATE_LIMIT_PER_HOUR` still overrides; production stays 5/hour); rate-limit rejections now return HTTP 429 with `Retry-After`.
- `PROMPTS.md` / `ABUSE_PROTECTION.md` updated to document the dev/prod defaults.
- `BUILD_LOG.md` hours confirmed for Dec 16–19 (5/7/6/7h); `RETRO.md` intake-prompt section filled with the real scaffold prompt; `README.md` demo video link added.
