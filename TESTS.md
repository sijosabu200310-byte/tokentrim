# Automated Tests

Run the complete verification suite from the repository root with:

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

All tests use local fixtures, mocked globals, and injected in-memory/mocked storage; they do not call external services or require secrets.

Latest verified run (2026-12-19): **12 test files, 65 tests passed** (`vitest run`). `npm run lint`, `npm run typecheck`, and `npm run build` all passed with exit code `0`.

## Cost Engine & Catalog

- `tests/engine.test.ts` (10 tests): per-token cost calculations, model selection, caching, batching, routing, savings verdicts, zero-volume workloads, and proof that summed lever savings equal current cost minus final cost (no double-counting).
- `tests/tiers.test.ts` (5 tests): verifies tier entries reference valid catalog models with source URLs, effective-date pricing schedule (`gemini-3.8-flash` switching on `2027-01-01`), verified live Groq pricing for `gpt-oss-120b` / `gpt-oss-20b`, exclusion of `kimi-k2-instruct` (unverifiable Groq pricing — removed from catalog), and exclusion of `manual_review` models from `MODEL_TIERS` recommendations.

## LLM Intake & Validation

- `tests/intake.test.ts` (16 tests): valid intake payloads, unknown-model mapping, rejected payloads, bounds validation, clamping, failure mapping, hourly IP rate limiting with injected clock, concurrent reservation budget cap, `$5` hard cap enforcement, unknown reservation rejection, stale-reservation expiration (`300s` TTL protecting active reservations), safe late settlement, and idempotent duplicate settlement.
- `tests/intake-route.test.ts` (9 tests): oversized body rejection (`413`), malformed JSON (`400`), character-limit rejection, fail-closed `503` when budget reservation or settlement fails, billing reported `usageMetadata` even on schema failure, `20s` timeout abort + settlement, zero-cost settlement on unbilled provider HTTP errors, and charging `usageMetadata` when reported on HTTP errors.

## Supabase Usage Store

- `tests/usage-store.test.ts` (2 tests): verifies `SupabaseUsageStore` fails closed when `reserve_daily_budget` or `settle_daily_budget` RPCs fail and passes `p_stale_after_seconds: 300`.

## Leads, Reports & Sharing

- `tests/leads-route.test.ts` (7 tests): email validation and case normalization, idempotent duplicate handling without redelivery, production Resend sender selection without leaking keys, rate-limit denial (`429`), fail-closed persistence error (`503`), oversized payload (`413`), and HTML escaping of report URLs in email HTML.
- `tests/reports-route.test.ts` (3 tests): oversized payload (`413`), malformed JSON (`400`), and per-request usage-store initialization so runtime configuration is respected.
- `tests/public-report.test.ts` (6 tests): lead payload validation (email, honeypot, spend band), public report view-model privacy, and report title generation.

## UI & Storage Helpers

- `tests/ui-helpers.test.ts` (3 tests): currency formatting, report-save messaging, and validated workload storage round-trips.
- `tests/workload-storage.test.ts` (2 tests): browser storage round-trip validation and fallback behavior.
- `tests/workload.test.ts` (1 test): valid workload line schema check.
- `tests/count-up.test.ts` (1 test): count-up easing and exact target completion value.