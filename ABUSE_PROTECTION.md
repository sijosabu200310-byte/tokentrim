# Abuse protection

- `POST /api/reports`: 20 requests per IP per fixed hour; workload JSON is limited to 64 KiB and at most 8 lines. Only validated workload input is stored. Report IDs are random, URL-safe 10-character values.
- `POST /api/leads`: 5 requests per IP per fixed hour; request JSON is limited to 8 KiB. Email is capped at 254 characters, company at 120, role at 100, and the honeypot must remain empty. Lead details are never included in public reports.
- `POST /api/intake`: 5 requests per IP per hour by default and 1,500 input characters by default (`INTAKE_RATE_LIMIT_PER_HOUR`, `INTAKE_MAX_INPUT_CHARS`).
- AI intake has a `$2` default daily spend cap in UTC (`DAILY_LLM_BUDGET_USD`). When the next estimated call would reach the cap, intake is rejected with a manual-form message. Successful calls add their measured or estimated cost to `usage_daily`.
- With Supabase configured, rate limits and daily usage are shared across serverless instances. Without it, intake retains the in-memory local-development fallback; public reports and lead saving return friendly unavailable responses.
- All tables have row-level security enabled and no public policies. The service-role key is read only by server code and must never use a `NEXT_PUBLIC_` prefix.