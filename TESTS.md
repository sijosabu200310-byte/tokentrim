# Automated Tests

Run the complete automated test suite from the repository root with:

```sh
npm test
```

The tests use local fixtures and injected in-memory storage; they do not call external services or require secrets.

## Cost Engine

- `tests/engine.test.ts` covers per-token cost calculations, model selection, caching, batching, routing, savings verdicts, and zero-volume workloads. The test **"avoids double counting and caches the recommended model, not the original"** verifies that summed lever savings equal the difference between current and final cost, proving levers are not double-counted.
- `tests/tiers.test.ts` checks that tier entries reference catalog models and have source URLs.

## LLM Output Validation

- `tests/intake.test.ts` covers valid intake payloads, unknown model mapping, rejected payloads, bounds validation, clamping, and intake failure mapping. Its usage-store rate and spend limit tests are also listed under Intake Limits.

## Intake Limits

- `tests/intake.test.ts` checks hourly IP rate limiting with an injected clock and daily spend accumulation/cap behavior in the in-memory usage store.

## Leads and Sharing

- `tests/public-report.test.ts` covers lead payload validation (email, honeypot, spend band), public report view-model contents and privacy, and report title generation.

## Helpers

- `tests/ui-helpers.test.ts` covers currency formatting, report-save messaging, and validated workload storage round-trips.
- `tests/workload.test.ts` checks that a valid workload line passes the workload schema.