# Pricing Sources

## Anthropic
- claude-opus-5-5: input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- claude-sonnet-5-5: input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- claude-haiku-5-5: input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching: read $0.20 / $0.10 / $0.01 per 1M tokens (flagship / mid / small)

## OpenAI
- gpt-6-astra: input $10 / output $50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- gpt-6.1-sol: input $2 / output $10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- gpt-6-luna: input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Prompt caching: read $1 / $0.10 / $0.01 per 1M tokens (flagship / mid / small)

## Google
- gemini-3.1-pro-preview: input $2 / output $12 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- gemini-3.8-flash: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- gemini-3.5-flash-lite: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Prompt caching: read $0.20 / $0.15 / $0.03 per 1M tokens (flagship / mid / small)

## Mistral
- mistral-large-4: input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/models/pricing — checked 2026-12-16
- mistral-small-4: input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/models/pricing — checked 2026-12-16
- ministral-3-8b: input $0.15 / output $0.15 per 1M tokens — https://docs.mistral.ai/models/pricing — checked 2026-12-16
- Prompt caching: read $0.07 / $0.015 / $0.015 per 1M tokens (flagship / mid / small)

## DeepSeek
- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- deepseek-v4-1-flash: input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Prompt caching: read $0.044 / $0.006 per 1M tokens (flagship / small)

## Groq
- kimi-k2-instruct: input $1 / output $3 per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- gpt-oss-120b: input $0.15 / output $0.60 per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- gpt-oss-20b: input $0.075 / output $0.30 per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- Prompt caching: read $0.50 / $0.075 / $0.0375 per 1M tokens (flagship / mid / small)

## Notes and assumptions
- Gemini 3.8 Flash uses the standard price effective 2027-01-01 (intro price 0.75/3.75 ends 2026-12-31).
- DeepSeek prices are peak rates and its 50% "batch" discount represents off-peak scheduling.
- DeepSeek has no mid-tier model.
- The engine prices cached tokens at the cache-read rate and ignores cache-write fees (a known simplification).
- Anthropic Fable/Mythos models are excluded.