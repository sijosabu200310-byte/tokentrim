# TokenTrim Architecture

## 1. Project overview and purpose

TokenTrim is a Next.js application that estimates monthly LLM API cost from a structured workload and compares it with deterministic model, routing, caching, batching, and committed-capacity recommendations. It supports a plain-English intake assistant, manual workload editing, local browser persistence, shareable Supabase-backed reports, and lead capture.

The application is assignment-scoped. AI is an intake mechanism only: it extracts form values, but never performs cost calculations or recommendation decisions. The cost engine and report view are deterministic TypeScript code.

## 2. System architecture

```mermaid
flowchart LR
  U[Engineer] --> F[Next.js App Router UI]
  F -->|Workload form| V[Zod workload validation]
  F -->|Plain-English text| I[POST /api/intake]
  I --> G[Gemini generateContent]
  G --> Z[Zod intake validation]
  Z --> V
  V --> C[Deterministic cost engine]
  C --> R[Results page]
  F -->|Validated workload| P[POST /api/reports]
  P --> S[(Supabase reports)]
  S --> R1[Public /r/id report]
  R1 --> O[OpenGraph image]
  F -->|Optional lead| L[POST /api/leads]
  L --> DB[(Supabase leads)]
  L --> E[Resend report email]
  F <-->|Fallback| LS[(Browser localStorage)]

  subgraph Shared Server Services
    I --> U1[(usage_daily)]
    I --> RL[(rate_limits)]
    P --> RL
    L --> RL
  end
```

## 3. Implemented data flow

1. The home page renders `WorkloadForm` and optionally lets the user enter plain text or use an example workload.
2. Plain text is sent to `POST /api/intake`. The server checks input length, IP rate limits, Gemini configuration, UTC daily spend, and a 20-second AbortController timeout.
3. Gemini receives a constrained JSON system prompt and catalog IDs. Temperature is zero, output is requested as JSON, and the model call has a maximum of 1,600 output tokens (with a 2,400-token budget reservation).
4. The response is JSON-parsed and validated by Zod. Unknown catalog-like names are mapped by conservative rules where possible. Out-of-range numeric values are clamped. Malformed or unmapppable output is rejected.
5. Valid lines are added to the manual form with an explicit review notice. The UI still owns the source of truth and requires manual Zod validation before calculation.
6. On submission, the workload is validated in the browser and again on the server. It is saved in `localStorage` first.
7. `POST /api/reports` validates the body and, when Supabase is configured, applies an IP rate limit and stores the workload JSON under a random 10-character base64url ID.
8. The `/r/[id]` route retrieves and revalidates the saved workload, calls the cost engine, and renders `ReportView` plus an OpenGraph image route.
9. The results route also serves as a local fallback when sharing is unavailable: it reads the saved workload from `localStorage` and calculates locally.
10. Lead capture optionally inserts normalized lead fields and can send a report link through Resend. Public report view models intentionally exclude lead identity fields.

## 4. Frontend and backend architecture

**Implemented frontend**

- Next.js App Router, React client components, strict TypeScript, and Tailwind CSS.
- `WorkloadForm` manages up to eight workload lines, example/reset actions, field errors, inferred-field indicators, browser persistence, and report submission.
- `IntakePanel` is dynamically loaded client-side and contains the plain-English assistant fallback behavior.
- `WorkloadLineRow` provides user-editable model, task, quality, token, volume, caching, and batching inputs.
- `ReportView` presents current/final monthly spend, annual savings, per-lever savings, and recommendation context.
- `results/page.tsx` loads browser-stored workloads only if public saving fails.

**Implemented backend**

- Three App Router API routes: `/api/intake`, `/api/reports`, and `/api/leads`.
- Route-level request limits and Zod schema validation.
- Server-only Supabase service-role integration and `server-only` database module guards.
- Node.js runtime is declared for routes that use Node crypto or server libraries.

## 5. Database and persistence

**Implemented**

Supabase PostgreSQL is optional and activated only when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are both present. The schema defines:

- `reports`: random text ID and workload JSONB.
- `leads`: optional report reference plus email, company, role, spend band, and lead kind.
- `usage_daily`: UTC daily spend and active `reserved_usd` in USD.
- `usage_reservations`: per-request budget holds with `'reserved'`, `'settled'`, and `'expired'` states and a `300s` stale-reservation TTL.
- `rate_limits`: hashed-IP key, fixed-window start, and request count.

RLS is enabled on all tables and no public policies are created. The application uses the Supabase service role only from server code. `check_rate_limit`, `reserve_daily_budget` (with `300s` stale-reservation recovery), `settle_daily_budget`, and `save_lead_once` are security-definer functions revoked from `public`/`anon`/`authenticated` and granted only to `service_role`.

The browser stores the editable workload and report input under `localStorage` keys. No report is persisted locally when public report storage succeeds, although report input remains stored for fallback behavior.

**Without Supabase**

`POST /api/intake`, `POST /api/reports`, and `POST /api/leads` fail closed with HTTP `503` when `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is missing or if shared usage RPCs fail. `InMemoryUsageStore` is retained for unit tests and local development helpers. The manual workload form and browser-local `/results` fallback remain usable.

**Partially implemented**

Supabase and email configuration are operationally configurable, but there is no schema migration runner or deployment provisioning workflow in the application. Report IDs are not cryptographically high entropy in a security sense: they are 10 characters from a 64-bit random buffer encoded in base64url.

## 6. AI integration and structured output validation

Gemini is called directly through its REST generateContent endpoint with the API key in the query string only on the server. The catalog and prompt are built in `src/lib/intake/prompt.ts`; the runtime appends all current model IDs and metadata.

The structured contract is strict Zod validation: exact provider/task/quality enums, finite positive or non-negative numbers, and line/share bounds. The response permits at most eight lines. Unknown model IDs are mapped from recognizable provider/model patterns; if no safe mapping exists, the whole intake is rejected and the manual form remains available. Numeric values are clamped to the workload schema limits.

AI does not calculate cost. Caching, routing, batching, committed capacity, verdicts, and model downgrade remain deterministic code.

**Fallback behavior**

The UI retains manual entry for missing Gemini configuration, HTTP/provider errors, invalid JSON or shape, network failure, timeout, daily caps, usage-store failure, and rate limits.

## 7. Deterministic cost engine

The engine calculates each workload line independently:

- Current monthly cost = monthly requests × (input tokens × input price + output tokens × output price) ÷ 1,000,000.
- Zero-volume workloads produce zero costs and no negative savings.
- Annual savings equal monthly savings × 12.
- Verdict thresholds are `< $50` efficient, `$50–$1,000` moderate, and `> $1,000` high.

For quality `good_enough`, the downgrade lever considers catalog tiers 1–2 and selects the cheapest viable model. For `cheapest`, it considers tiers 1–3. `frontier` disables the downgrade lever. The final recommendation is the model selected by downgrade and remains the main model for later cache and batch calculations.

## 8. Optimization sequence and lever behavior

The exact implemented order is:

1. **Model downgrade** — costs all qualifying tier models at the line's input/output volume and selects the cheapest lower-base-cost model.
2. **Request routing** — for non-frontier quality, when the recommended model is not a configured routing target tier, a configured task-specific share is modeled across the recommended model and the cheapest model in the target tier.
3. **Prompt caching** — repeated-prefix share is applied at the model's cached input rate. Models can exclude the batchable share from caching; models explicitly marked `stacksBatchWithCache` cache all requests.
4. **Batch processing** — the batchable share receives the model batch discount. The engine recomputes the cache-adjusted input rate for supporting models and does not apply caching twice to providers that do not support stacking.
5. **Committed capacity** — a flat 20% discount is applied to the remaining cost.

Each applied lever uses `Math.min(before, Math.max(0, proposedAfter))`, so it cannot increase cost or produce negative savings. Routing target tier and task shares are defined in `src/lib/data/tiers.ts`.

## 9. Double-counting prevention

Savings are recorded as `beforeCost - afterCost` at each sequential step, and the next step begins from the previous post-discount cost. The engine separately applies cache and batch rates, uses provider capability flags, and prevents caching a batchable share when the model disallows stacking. Routing is included before caching and batching, and the same route mix is carried through those later calculations. Tests verify that summed lever savings equal current cost minus final cost.

## 10. Technology choices and technical justification

- **Next.js 16 App Router and React 19** provide colocated pages, server routes, public report rendering, metadata, and client interactivity.
- **TypeScript strict mode** keeps workload, catalog, calculation, and API contracts explicit.
- **Zod** validates both AI-generated and externally submitted data at boundaries.
- **Gemini REST API** provides server-controlled plain-English extraction without embedding secrets in the browser.
- **Supabase PostgreSQL** supplies shared persistence and shared serverless usage counters.
- **Resend** provides optional report-link email delivery; fallback delivery is shown on screen.
- **Vitest** provides focused, secret-free unit and helper tests.
- **GitHub Actions** runs lint, typecheck, test, and production build on pushes and pull requests.

## 11. Security and secret management

Secrets are server-only environment variables: `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, and `RESEND_FROM`. `NEXT_PUBLIC_SITE_URL` is intentionally public configuration. Supabase RLS is enabled and public policies are omitted. Email and lead data are not returned in public report view models. Request bodies are size-limited and workload JSON is Zod-validated. Report IDs are random URL-safe strings.

No secret is included in source. The environment example exists, but runtime configuration must be supplied by deployment.

## 12. Rate limits, budget, and latency protection

- AI intake: 5 calls/hour/IP by default, 1,500 input characters, 8 KiB streaming body limit (`413`), 20-second provider timeout, 1,600 output tokens (2,400-token reservation).
- Daily Gemini spend: default $2 in UTC, estimated before a call and corrected from provider usage metadata when available. The condition rejects when `current daily spend + estimated call cost >= budget`.
- Reports: 20 requests/hour/IP, 64 KiB body limit, maximum eight lines.
- Leads: 5 requests/hour/IP, 8 KiB body limit, honeypot, and field-length validation.
- Supabase fixed-window counters hash IP addresses. The in-memory fallback is development-only and process-local.
- Provider and database failures return manual/form or local fallback responses where implemented.

## 13. Current technical limitations

- AI extraction remains a best-effort external service; there is no retry or queue.
- Billing estimates use static catalog prices and ignore reasoning tokens, cache-write fees, taxes, provider-specific contract terms, latency, and quality regression. Pricing files explicitly include future or illustrative model assumptions; independent verification remains time-sensitive.
- Routing share and 20% committed capacity are assumptions, not measured provider integrations or contract offers.
- Supabase public reports contain workloads without authentication or deletion controls.
- The public report ID is 10 characters and reports have no rate-limited retrieval check; this is not an authentication mechanism.
- Daily-spend accounting is not transactionally atomic with the Gemini call and can undercount failed/shared-store updates.
- Shared rate-limit inserts do count blocked requests because the SQL function increments before checking the limit.
- The in-memory usage store does not scale across processes.
- Resend delivery depends on optional environment configuration and a verified sender/domain for real delivery.
- No audit, retention, analytics, observability, or data-deletion process is implemented.

## 14. Scaling strategy for 10,000 reports per day

The current architecture can be adapted incrementally:

- Add cached static data and read replicas or a managed database pool for report retrieval; move large JSON workloads to object storage if report size grows.
- Replace fixed-window IP counters with Redis or a managed edge rate limiter and add distributed idempotency.
- Validate and calculate in workers or a dedicated report service, while preserving the existing Zod and deterministic engine boundaries.
- Queue or debounce AI intake calls; add provider retries with jitter, circuit breaking, and per-model/provider budgets.
- Introduce transactional usage accounting and reconciliation from provider billing or usage logs.
- Add report TTL/deletion, stronger random IDs, abuse monitoring, signed URLs, and privacy controls.
- Use CDN caching for immutable public reports and OpenGraph images where workload data and privacy policy allow.
- Horizontally scale the Next.js application behind a managed deployment platform; keep report generation side-effect free.
- Add metrics, traces, structured logs, synthetic checks, alerting, and load tests before production launch.

## Implementation status summary

- **Implemented:** manual workload entry, deterministic cost engine, quality tiers, plain-English Gemini intake, Zod validation, local persistence, public report storage, lead capture, rate limits, daily budget, OpenGraph reports, automated tests, and CI.
- **Partially implemented:** live Supabase/email deployment setup, abuse protection without the service-role/shared-store fallback, real caching/batching/routing provider support, and usage observability.
- **Planned improvements:** production-grade authentication/privacy, verified sender/domain, provider contract data, transactional usage reconciliation, queue/retry/circuit-breaker handling, CDN/caching, and the scaling controls above.
