# Project context (read this first)

App: LLM Cost Optimizer (working name: tokentrim), a free web tool where an engineer describes their LLM API workload and gets a cost breakdown with savings recommendations. No login.

Stack (do not change): Next.js App Router, TypeScript strict, Tailwind, zod, Vitest.

Hard rules:
- Cost engine and recommendations are deterministic code. AI is used ONLY for the plain-English intake feature.
- Every price must trace to an official pricing page (see PRICING_SOURCES.md).
- No secrets in the repo or client bundle. LLM calls go through server routes only.
- LLM intake output must be validated with zod; on failure, fall back to the manual form.
- Do not rewrite existing files unless asked. Match the existing code style and folder structure.
- Add or update tests for any logic you change.

Folder layout: src/app, src/lib/types.ts, src/lib/data/models.ts, src/lib/engine, src/lib/validation, tests.

Current status: Root-level Next.js App Router scaffold complete; tests, typecheck, lint, build, and dependency audit pass.