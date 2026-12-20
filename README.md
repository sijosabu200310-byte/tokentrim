# tokentrim
Free tool that shows engineers how much they can save on LLM API bills: describe your workload in plain English, get a cost breakdown with model downgrade, caching, batching, and routing savings. Built for the Meterline Round 1 assignment.
Report email is optional; the report link is always shown on screen as a fallback. Production email requires a sender domain verified in Resend.

## Production Configuration

Daily AI intake accounting requires Supabase; it fails closed if `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is unavailable. Apply `supabase/schema.sql` to the project before enabling intake. Set `DAILY_LLM_BUDGET_USD` to a value from `0` to `5`; the application clamps larger values to `$5`. Keep the Gemini key server-side as `GEMINI_API_KEY`.

Email credentials and sender identities are separate by deployment environment. Set `RESEND_API_KEY_DEVELOPMENT` and `RESEND_FROM_DEVELOPMENT` for local development, and `RESEND_API_KEY_PRODUCTION` and `RESEND_FROM_PRODUCTION` in the Vercel Production environment. In Resend, add a domain you control under **Domains**, publish the DNS records Resend provides, and wait for its dashboard to show the domain as verified before using an address at that domain. Do not copy a test sender into Production. Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS origin for each environment. A failed email does not discard the saved lead; the report link remains available in the UI.

For Vercel, configure the Supabase URL/service-role key, Gemini key, budget, intake limits, site URL, and production Resend key/sender in **Project Settings > Environment Variables**, scoped to Production. Configure development Resend values only for Development/Preview as appropriate. Never expose the Supabase service-role key, Gemini key, or Resend keys through `NEXT_PUBLIC_*` variables.

## Local Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

## Documentation

- `ARCHITECTURE.md` — system design, data flow, Supabase schema, and security boundaries
- `ABUSE_PROTECTION.md` — rate limits, payload caps, atomic daily budget, and fail-closed behavior
- `PRICING_SOURCES.md` — official provider pricing links, effective dates, and verification status
- `MODEL_TIERS.md` — benchmark-backed quality tiers and model selection rules
- `PROMPTS.md` — plain-English intake prompt, schema, and cost/abuse limits
- `TESTS.md` — automated test suite inventory and latest verified run
- `BUILD_LOG.md`, `RETRO.md` — six-day build log and engineering retrospective
- `DEVLOG.md` — chronological developer log derived from Git history
- `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md` — go-to-market plan and assumptions
- `SUBMISSION_CHECKLIST.md` — assignment deliverable audit and production deployment checklist

Demo video of live site = (https://www.loom.com/share/b3b3dd0499fc4eebbd6dcce81ca992c3)