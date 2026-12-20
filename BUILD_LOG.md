# Build Log

## Day 1 — 2026-12-16
**Hours worked:** 5 hours
**Shipped today:** Established the repository and Next.js 16 / React 19 / TypeScript strict / Tailwind foundation (`cb7f6b7`, `4e8a306`, `5fe3cf6`). Implemented the deterministic cost engine with ordered levers and regression tests (`fac099b`), initial model catalog and `PRICING_SOURCES.md` (`9ad13d2`), benchmark-backed quality tiers and `MODEL_TIERS.md` (`3846a05`), and the workload form, browser persistence, and results page (`06c6de9`).
**Learned:** Separating deterministic cost math from input/extraction makes calculations testable and keeps Zod validation strictly at the application boundary.
**Stuck on:** [USER INPUT REQUIRED — no issue log or commit note records a specific blocker.]
**Tomorrow:** Build schema-validated plain-English AI intake with fallback behavior, limits, and sharing.

## Day 2 — 2026-12-17
**Hours worked:** 7 hours
**Shipped today:** Added the Gemini plain-English intake route, constrained JSON system prompt, Zod output parsing, unknown-model mapping, clamping, timeout, and failure mapping (`ff4f08d`). Added Supabase report storage, `/r/[id]` public reports, Open Graph images, lead capture, optional Resend email delivery, report-save fallbacks, and privacy tests (`f88150f`). Added the GitHub Actions CI workflow for lint, typecheck, tests, and build (`4731f25`).
**Learned:** AI belongs solely at the extraction boundary while deterministic TypeScript owns all savings math.
**Stuck on:** [USER INPUT REQUIRED — no issue log or commit note records a specific blocker.]
**Tomorrow:** Refine UI integration, dynamically load intake panel, and harden security and accounting.

## Day 3 — 2026-12-18
**Hours worked:** 6 hours
**Shipped today:** Committed CI workflow update (`46e9740`). In the working tree (uncommitted): refactored the workload UI with a dynamically loaded `IntakePanel`, multi-line enter/exit transitions, count-up animations (`useCountUp.ts`), and larger mobile tap targets. Hardened API routes with streaming body-size limits (`readJsonBody.ts`), strict intake request validation, split development/production Resend env vars, HTTPS enforcement, `save_lead_once` advisory-lock deduplication, atomic `reserve_daily_budget` / `settle_daily_budget` Supabase RPCs, and fail-closed `503` checks. Audited `PRICING_SOURCES.md` and `MODEL_TIERS.md`, adding effective-date pricing (`gemini-3.8-flash` switching on `2027-01-01`). Drafted `ARCHITECTURE.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md`, `BUILD_LOG.md`, and `RETRO.md`.
**Learned:** Conservative reservation + settlement prevents concurrent requests from exceeding the daily spend cap, and explicit effective-date schedules avoid stale pricing assumptions.
**Stuck on:** [USER INPUT REQUIRED — no issue log or personal note records a specific blocker.]
**Tomorrow:** Complete remaining security/accounting hardening, verify Groq pricing, align docs with code, and run full verification.

## Day 4 — 2026-12-19
**Hours worked:** 5 hours
**Shipped today:** (Uncommitted in working tree.) Completed stale-reservation recovery with a 300-second TTL (`'expired'` state, idempotent migration, consistent `usage_daily` → `usage_reservations` lock order, and late-settlement accounting) in `supabase/schema.sql`, `src/lib/usage/store.ts`, and `src/lib/db/supabase.ts`. Moved `reports` API usage-store creation inside `POST`; added HTTP `413` for oversized bodies in `leads` and `reports`; HTML-escaped emailed report URLs; refined `intake` error handling to settle `0` on unbilled provider HTTP errors while charging reported `usageMetadata`; cleaned the `"choose null?"` prompt fragment; removed duplicated `## Pricing Review` in `MODEL_TIERS.md`; restored accidental `.DS_Store` diff. Re-verified live Groq `gpt-oss-120b` (`$0.33/$0.71`, cached `$0.17`) and `gpt-oss-20b` (`$0.17/$0.36`, cached `$0.09`) pricing against `console.groq.com`; removed `kimi-k2-instruct` from the catalog entirely after confirming Groq publishes no pricing card for it or `kimi-k2-instruct-0905` and neither appears on the supported-models page. Added regression tests (`reports-route.test.ts` + new cases across 5 test files). Synchronized documentation (`TESTS.md`, `PROMPTS.md`, `ABUSE_PROTECTION.md`, `ARCHITECTURE.md`, `README.md`, `RETRO.md`, `SUBMISSION_CHECKLIST.md`). Verified: `npm test` (12 files, 65 tests passed), `npm run lint`, `npm run typecheck`, and `npm run build` all exited `0`.
**Learned:** Atomic reservation recovery must never touch active reservations, and explicit unbilled HTTP errors should not drain a shared daily cap.
**Stuck on:** `kimi-k2-instruct` official model page did not expose a pricing card (resolved by removing the model from the catalog); production Supabase migration, Resend domain verification, and Vercel deployment remain pending manual setup.
**Tomorrow:** Review and commit changes, run production setup checklist, and complete personal reflection/interview inputs.

## Day 5 — 2026-12-20
**Hours worked:** 6 hours
**Shipped today:**  Complete `[USER INPUT REQUIRED]` sections in `BUILD_LOG.md`, `RETRO.md`, and `PROMPTS.md`. Commit reviewed changes cleanly on `main`. Apply `supabase/schema.sql`, verify Resend domain, configure Vercel Production environment variables, and deploy. Created demo video of live site


