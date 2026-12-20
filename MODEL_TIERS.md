# Model Tiers

## Chat

| Level | Models |
| --- | --- |
| 1 | claude-opus-5-5, gpt-6-astra, gpt-6.1-sol |
| 2 | claude-sonnet-5-5, gemini-3.8-flash, deepseek-v4-1-flash, gpt-6-luna, deepseek-v4-pro, claude-haiku-5-5 |
| 3 | gemini-3.1-pro-preview, mistral-large-4, gemini-3.5-flash-lite, mistral-small-4, gpt-oss-120b, gpt-oss-20b, ministral-3-8b |

## Summarisation

| Level | Models |
| --- | --- |
| 1 | claude-opus-5-5, gpt-6-astra, gpt-6.1-sol |
| 2 | claude-sonnet-5-5, gemini-3.8-flash, deepseek-v4-1-flash, gpt-6-luna, deepseek-v4-pro, claude-haiku-5-5 |
| 3 | gemini-3.1-pro-preview, mistral-large-4, gemini-3.5-flash-lite, mistral-small-4, gpt-oss-120b, gpt-oss-20b, ministral-3-8b |

## RAG QA

| Level | Models |
| --- | --- |
| 1 | claude-opus-5-5, gpt-6-astra, gpt-6.1-sol |
| 2 | claude-sonnet-5-5, gemini-3.8-flash, deepseek-v4-1-flash, gpt-6-luna, deepseek-v4-pro, claude-haiku-5-5 |
| 3 | gemini-3.1-pro-preview, mistral-large-4, gemini-3.5-flash-lite, mistral-small-4, gpt-oss-120b, gpt-oss-20b, ministral-3-8b |

## Classification / Extraction

| Level | Models |
| --- | --- |
| 1 | claude-opus-5-5, gpt-6-astra, gpt-6.1-sol, claude-sonnet-5-5, gemini-3.8-flash, deepseek-v4-1-flash, gpt-6-luna, deepseek-v4-pro, claude-haiku-5-5 |
| 2 | gemini-3.1-pro-preview, mistral-large-4, gemini-3.5-flash-lite, mistral-small-4, gpt-oss-120b |
| 3 | gpt-oss-20b, ministral-3-8b |

## Code Generation

| Level | Models |
| --- | --- |
| 1 | claude-opus-5-5, gpt-6-astra, gpt-6.1-sol |
| 2 | claude-sonnet-5-5, gemini-3.8-flash, deepseek-v4-1-flash, gpt-6-luna, deepseek-v4-pro, claude-haiku-5-5 |
| 3 | gemini-3.1-pro-preview, mistral-large-4, gpt-oss-120b, mistral-small-4 |

## Agentic

| Level | Models |
| --- | --- |
| 1 | claude-opus-5-5, gpt-6-astra, gpt-6.1-sol |
| 2 | claude-sonnet-5-5, gemini-3.8-flash, deepseek-v4-1-flash, claude-haiku-5-5 |
| 3 | gpt-6-luna, deepseek-v4-pro |

## Method

Base tiers follow the [Artificial Analysis Intelligence Index](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5): Tier 1 is above 50, Tier 2 is 35 to 49, and Tier 3 is below 35. Approximate scores depend on reasoning effort: Claude Opus 5.5 52-58, GPT-6 Astra 51-57, GPT-6.1 Sol 50-55, Gemini 3.8 Flash 41, DeepSeek V4.1 Flash 39, GPT-6 Luna 37, DeepSeek V4 Pro 36, Claude Haiku 5.5 35, Gemini 3.1 Pro Preview 30, Mistral Large 4 26, and Gemini 3.5 Flash-Lite 11.7.

## Where I Used Judgment

- Classification and extraction moves every model up one tier because it is an easy task.
- Code generation and agentic exclude the weakest models.
- Claude Sonnet 5.5 is Tier 2 although one Artificial Analysis listing shows 31 at medium effort: the same benchmark suite scores it well above Haiku at higher effort, and Anthropic reports it ahead of Haiku 5.5 on GDPval-AA.
- Mistral Small 4, Ministral 3 8B, gpt-oss-120b, and gpt-oss-20b had no independent index score found, so they are Tier 3 only.
- "Flagship/mid/small" labels in the catalog are size labels, not quality tiers.
- Scores vary by reasoning effort and index version; checked 2026-12-16. Reasoning-token costs are not modelled.

## Sources

- [Artificial Analysis model leaderboard](https://artificialanalysis.ai/leaderboards/models)
- [Artificial Analysis Intelligence Index v5](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5)
- [Anthropic Claude Haiku 5.5 announcement](https://venturebeat.com/technology/anthropic-launches-claude-haiku-5-5-with-90-api-price-reduction-matching-gpt-6-luna)
- [Gemini 3.5 Flash-Lite on OpenRouter](https://openrouter.ai/ja/google/gemini-3.5-flash-lite)

## Pricing Review

Model pricing is maintained separately in `PRICING_SOURCES.md` and the model catalog. Prices were checked against provider-owned sources on 2026-12-18 (with Groq `gpt-oss-120b` and `gpt-oss-20b` re-verified on 2026-12-19). Groq-hosted `kimi-k2-instruct` was removed from the catalog on 2026-12-19 because neither `kimi-k2-instruct` nor `kimi-k2-instruct-0905` exposes a pricing card on `console.groq.com` and neither appears on the supported-models page — the engine never prices models without an official source. Gemini 3.8 Flash's $1.50/$7.50 standard price takes effect on 2027-01-01; the current rate is $0.75/$3.75 through 2026-12-31.