# Pricing Sources

Prices below were rechecked against official provider documentation on 2026-12-18. Unless noted, prices are USD per 1 million tokens for standard API inference. Model availability, endpoint, context length, region, service tier, and negotiated pricing can change the bill.

## Anthropic
- claude-opus-5-5: input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- claude-sonnet-5-5: input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- claude-haiku-5-5: input $0.10 / output $0.50 per 1M tokens for prompts up to 100k tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt cache reads are $0.20 / $0.10 / $0.01 per 1M tokens. Cache writes cost 1.25x for 5-minute writes or 2x for 1-hour writes; the engine does not model write fees or cache lifetime.

## OpenAI
- gpt-6-astra: input $10 / output $50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- gpt-6.1-sol: input $2 / output $10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- gpt-6-luna: input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- Cached input: $1 / $0.10 / $0.01 per 1M tokens. OpenAI also lists 30-minute and 12-hour cache-write rates; these are not included in the engine. Long-context and service-tier rates can differ.

## Google
- gemini-3.1-pro-preview: input $2 / output $12 per 1M tokens for prompts up to 200k tokens; higher rates apply above 200k — https://aistudio.google.com/docs/pricing#gemini-3.1-pro-preview — checked 2026-12-18
- gemini-3.8-flash: input $0.75 / output $3.75 through 2026-12-31; input $1.50 / output $7.50 effective 2027-01-01 — https://aistudio.google.com/docs/pricing#gemini-3.8-flash — checked 2026-12-18
- gemini-3.5-flash-lite: input $0.30 / output $2.50 — https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite — checked 2026-12-18
- Cache read rates: Pro $0.20 (up to 200k prompt tokens), Flash $0.075 through 2026-12-31 and $0.15 effective 2027-01-01, Flash-Lite $0.03. Google separately charges cache storage by token-hour; cache writes/storage costs are not modelled.

## Mistral
- mistral-large-4: input $0.70 / cached input $0.07 / output $2.10 per 1M tokens — https://docs.mistral.ai/models/mistral-large-4-0 — checked 2026-12-18
- mistral-small-4: input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/models/mistral-small-4-0-26-03 — checked 2026-12-18
- ministral-3-8b: input $0.15 / output $0.15 per 1M tokens — https://docs.mistral.ai/models/ministral-3-8b-25-12 — checked 2026-12-18
- Mistral Large 4 cache-read rate is explicitly shown on its model page. No cache rate was included for the other two models. The engine does not model cache writes or storage.

## DeepSeek
- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- deepseek-v4-1-flash: input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching: read $0.044 / $0.006 per 1M tokens (flagship / small)

## Groq
- kimi-k2-instruct / kimi-k2-instruct-0905: **removed from the catalog on 2026-12-19** — https://console.groq.com/docs/model/moonshotai/kimi-k2-instruct and https://console.groq.com/docs/model/moonshotai/kimi-k2-instruct-0905 expose no pricing card, and neither model appears on https://console.groq.com/docs/models; the earlier catalog value ($1 / $3 per 1M tokens) could not be verified against an official source, so the cost engine must not price it
- gpt-oss-120b: input $0.33 / cached input $0.17 / output $0.71 per 1M tokens — https://console.groq.com/docs/model/openai/gpt-oss-120b — checked 2026-12-19
- gpt-oss-20b: input $0.17 / cached input $0.09 / output $0.36 per 1M tokens — https://console.groq.com/docs/model/openai/gpt-oss-20b — checked 2026-12-19

## Notes and assumptions
- Gemini 3.8 Flash uses $0.75/$3.75 through 2026-12-31; the catalog switches to $1.50/$7.50 on 2027-01-01.
- DeepSeek prices shown are peak rates. The catalog does not apply the 50% off-peak rate as a batch discount; off-peak billing is time-dependent (01:00-04:00 and 06:00-10:00 UTC, Monday-Friday, excluding Chinese public holidays).
- DeepSeek has no mid-tier model.
- Cache-write fees and cache storage fees are not modelled; estimated caching savings therefore assume cache reads only and may overstate savings.
- The catalog's flat rates do not cover every context-length threshold, regional/service tier, modality, thinking-token overhead, or provider-specific cache/write/storage charge. Treat the calculated bill as an estimate, not an invoice forecast.
- Groq `gpt-oss-120b` and `gpt-oss-20b` prices were verified against their official model pages on `console.groq.com` on 2026-12-19. `kimi-k2-instruct` and `kimi-k2-instruct-0905` were re-checked on 2026-12-19: neither model page shows a pricing card and neither model is listed on the supported-models page, so `kimi-k2-instruct` was removed from `models.ts` entirely rather than kept as `manual_review` — the engine never computes costs from unverified prices. If Groq later publishes official pricing, the model may be re-added with a verified `sourceUrl` and `checkedDate`.
- Batch discounts remain provider/model specific. The engine's generic discount assumptions are not a claim that every listed model/API supports batch pricing; check the official linked source before relying on a modeled batch saving.
- Anthropic Fable/Mythos models are excluded.