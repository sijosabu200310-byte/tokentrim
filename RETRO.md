# Retrospective

## 1. Hardest bug

The repository does not contain an issue tracker, debugging transcript, or commit message that identifies a single hardest bug. Therefore, [USER INPUT REQUIRED: describe the bug you remember encountering, your initial suspicion, and the debugging steps you took].

Based on the implementation, the most technically significant engineering defect class addressed during hardening was budget accounting consistency: an earlier version checked spend and added cost separately, and treated spend-counter update failures as non-fatal. That was replaced with atomic `reserve_daily_budget` / `settle_daily_budget` Supabase RPCs, a `usage_reservations` table with 300-second stale-reservation recovery (`'expired'` state + consistent `usage_daily` → `usage_reservations` lock order), fail-closed `503` responses on reservation/settlement errors, and zero-cost settlement on unbilled provider HTTP errors without `usageMetadata`.

A second risky area is cache and batch stacking. The engine has separate functions and a `stacksBatchWithCache` capability flag precisely because model pricing cannot be assumed uniform. Its test suite verifies sequential lever order, provider-specific stacking, and that the sum of lever savings equals current cost minus final cost. This evidence suggests the real root-cause prevention was regression testing rather than a special repair commit. The actual debugging path and resolution are not recoverable from Git history, so they must be confirmed by you.

## 2. Reversed decision

The Git evidence does not record a decision that was deliberately reversed or a commit discussion explaining why. The main architectural approach visible today, however, appears to distinguish extraction from calculation rather than giving AI control of recommendations. [USER INPUT REQUIRED: state the original approach you considered, what changed, and why].

The only reversal that can be described from source is not explicitly documented: the plain-English prompt was made an extraction contract and the browser results were given a manual/local fallback. The likely original concern was that users might rely on unconstrained model prose for numeric results. The implementation instead uses Zod for AI output and TypeScript for all cost math. This is a defensible, testable decision, but calling it a personal reversed decision would be speculation.

A similar shift is visible around persistence: earlier commits allowed `InMemoryUsageStore` to back API routes when Supabase was absent, whereas the hardened routes now fail closed (`503`) for AI intake, public report creation, and lead capture while preserving browser `localStorage` and the manual form as the offline fallback. Again, Git does not record the personal rationale, so you should supply your own account if you describe it as a reversed decision.

## 3. Intake prompt evolution

The repository records that plain-English intake was added on 2026-12-17, and `PROMPTS.md` marks the real-world failure section as `[USER INPUT REQUIRED]`. No test fixture or commit message records a real problematic input. Therefore, [USER INPUT REQUIRED: provide an actual prompt used during testing, the failure observed, the attempted fix, and whether it resolved the issue].

The prompt has a demonstrable hardening evolution in source. It treats the description as data, tells Gemini to ignore prompt-injection instructions, requires JSON-only output and exact catalog IDs, gives task-specific token defaults, and requires an `inferredFields` array. The runtime also appends a current catalog. This addresses vague input and prevents the model from choosing a provider/model outside the calculator.

The implementation's post-prompt validation is equally important. `parseIntakeResponse` strictly validates the whole shape, rejects unknown models that cannot be safely mapped, clamps impossible values, and marks inferred model IDs. For example, a recognizable unknown model can be mapped deterministically, but an unrecognized catalog ID produces a readable manual-form fallback rather than an invalid cost calculation. Temperature zero and `maxOutputTokens: 1600` (with a `2400`-token reservation) keep the extraction constrained and budget-bounded.

A vestigial `choose null?` fragment previously present in `INTAKE_SYSTEM_PROMPT` was cleaned on 2026-12-19 to match `PROMPTS.md` and the runtime validation contract.

## 4. AI coding tools

[USER INPUT REQUIRED: confirm which AI coding tools were used, and provide a verifiable conversation or edit example]. Repository evidence alone proves only that AI-oriented project context was written and that the application was developed with substantial tool assistance, not which assistant produced a specific line or which suggestion was wrong.

For AI intake, a useful verification example is catalog ownership. A proposed model name can look plausible but must match an exact runtime catalog ID. The code's unknown-model mapper prevents arbitrary names, and a strict Zod response test rejects malformed shape and unknown unmappable models. This is a code-level guard that catches a fabricated model ID regardless of which assistant authored the surrounding code.

[USER INPUT REQUIRED: identify one actual incorrect suggestion made by your tools and explain how you caught it]. It is not honest to invent a specific incorrect completion. The official answer should include the initial suspicion, the manual review or test that caught it, and the corrected implementation. If no incorrect suggestion is remembered, state that explicitly rather than fabricating a debugging anecdote.

## 5. Self-rating

**Discipline — [USER INPUT REQUIRED: 1–10].** Repository discipline is visible in strict TypeScript, Zod boundaries, tests, CI, and documentation, but the self-assessment needs your honest estimate and reasoning.

**Code quality — [USER INPUT REQUIRED: 1–10].** The code separates engine, validation, persistence, routes, components, and fixtures; verified test output confirms 65 passing tests across 12 files, plus passing lint, typecheck, and build. Areas for continued improvement include live end-to-end Supabase/Resend testing and adding runtime observability (`kimi-k2-instruct` pricing was resolved on 2026-12-19 by removing the model from the catalog after Groq published no verifiable price). Supply a rating based on your review habits and willingness to refactor, not merely test count.

**Design sense — [USER INPUT REQUIRED: 1–10].** The UI includes a clear manual intake area, line editing, inference notices, report hierarchy, and local fallback messaging. The repository does not include a design review or personal rationale for visual choices, so the rating and reasoning must come from you.

**Problem-solving — [USER INPUT REQUIRED: 1–10].** Strengths demonstrated in code include sequential lever accounting, Zod-clamped AI output, process-local/shared-store fallback, and deterministic tests. They do not prove every debugging experience. Give this rating based on real investigations and include one example of how you narrowed an issue.

**Product thinking — [USER INPUT REQUIRED: 1–10].** The product addresses a concrete cost-optimization need and includes manual fallback, sharing, lead capture, and an abuse budget. Missing product evidence includes user interviews, success metrics, pricing verification cadence, and privacy/deletion requirements. Explain whether you prioritized the right MVP scope and what you would change before launch.

## Personal inputs still needed

- Hardest bug: the actual bug, your initial suspicion, and debugging steps (Section 1).
- Reversed decision: the original approach, what changed, and why (Section 2).
- Intake prompt: one real failed prompt, the observed failure, the fix, and the outcome — or an explicit statement that none is remembered (Section 3; also `PROMPTS.md`).
- AI coding tools used, one verifiable example, and one actual incorrect suggestion you caught — or an explicit statement that none is remembered (Section 4).
- Honest 1–10 self-ratings with reasoning for discipline, code quality, design sense, problem-solving, and product thinking (Section 5).
