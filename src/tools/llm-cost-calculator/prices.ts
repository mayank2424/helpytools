/**
 * LLM API prices, USD per 1 million tokens, standard tier (not batch), copied only from each provider's official
 * pricing page on the date in `checked`. `cacheWrite` is the price to write the prompt cache where the provider lists
 * one (Anthropic: 5-minute write; OpenAI: 30-minute write). Models whose price could not be read on the official page
 * are left out. Update this file when prices change.
 */
export interface ModelPrice { id: string; name: string; input: number; cachedInput: number | null; cacheWrite: number | null; output: number; note?: string }
export interface Provider { provider: string; url: string; checked: string; note?: string; models: ModelPrice[] }

export const PRICES: Provider[] = [
  {
    provider: 'Anthropic',
    url: 'https://platform.claude.com/docs/en/about-claude/pricing',
    checked: '4 Dec 2026',
    note: 'Cache write is the 5-minute price. Claude 4.7 and later use a newer tokenizer that, per Anthropic, produces about 30% more tokens for the same text.',
    models: [
      { id: 'claude-fable-5.2', name: 'Claude Fable 5.2', input: 8, cachedInput: 0.2, cacheWrite: 10, output: 40 },
      { id: 'claude-opus-5.5', name: 'Claude Opus 5.5', input: 4, cachedInput: 0.2, cacheWrite: 5, output: 20 },
      { id: 'claude-sonnet-5.5', name: 'Claude Sonnet 5.5', input: 2, cachedInput: 0.1, cacheWrite: 2.5, output: 10 },
      { id: 'claude-haiku-5.5', name: 'Claude Haiku 5.5', input: 0.1, cachedInput: 0.01, cacheWrite: 0.125, output: 0.5, note: 'For prompts up to 100,000 tokens. Over that: input 0.50, cache write 0.625, cache read 0.05, output 2.50.' },
      { id: 'claude-opus-5', name: 'Claude Opus 5', input: 5, cachedInput: 0.5, cacheWrite: 6.25, output: 25 },
      { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', input: 2, cachedInput: 0.2, cacheWrite: 2.5, output: 10 },
      { id: 'claude-sonnet-4.6', name: 'Claude Sonnet 4.6', input: 3, cachedInput: 0.3, cacheWrite: 3.75, output: 15 },
      { id: 'claude-haiku-4.5', name: 'Claude Haiku 4.5', input: 1, cachedInput: 0.1, cacheWrite: 1.25, output: 5 },
    ],
  },
  {
    provider: 'OpenAI',
    url: 'https://developers.openai.com/api/docs/pricing',
    checked: '4 Dec 2026',
    note: 'Short-context prices. Long-context requests cost more; see the source. Cache write is the 30-minute price where listed.',
    models: [
      { id: 'gpt-6.2-astra', name: 'GPT-6.2 Astra', input: 8, cachedInput: 0.4, cacheWrite: 10, output: 40 },
      { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', input: 2, cachedInput: 0.1, cacheWrite: 2.5, output: 10 },
      { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', input: 1, cachedInput: 0.05, cacheWrite: 1.25, output: 5 },
      { id: 'gpt-6-luna', name: 'GPT-6 Luna', input: 0.1, cachedInput: 0.01, cacheWrite: 0.125, output: 0.5 },
      { id: 'gpt-5.5', name: 'GPT-5.5', input: 5, cachedInput: 0.5, cacheWrite: null, output: 30, note: 'Under 272K context.' },
      { id: 'gpt-5.4-mini', name: 'GPT-5.4 mini', input: 0.75, cachedInput: 0.075, cacheWrite: null, output: 4.5 },
      { id: 'gpt-4.1', name: 'GPT-4.1', input: 2, cachedInput: 0.5, cacheWrite: null, output: 8 },
      { id: 'gpt-4o-mini', name: 'GPT-4o mini', input: 0.15, cachedInput: 0.075, cacheWrite: null, output: 0.6 },
    ],
  },
  {
    provider: 'Google',
    url: 'https://aistudio.google.com/docs/pricing',
    checked: '4 Dec 2026',
    note: 'Gemini Developer API, paid tier. Output prices include thinking tokens. Cache storage per hour is not included here.',
    models: [
      { id: 'gemini-4-carbon', name: 'Gemini 4 Carbon', input: 4, cachedInput: 0.2, cacheWrite: null, output: 20 },
      { id: 'gemini-4-neon', name: 'Gemini 4 Neon', input: 3, cachedInput: 0.15, cacheWrite: null, output: 15 },
      { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', input: 1.5, cachedInput: 0.075, cacheWrite: null, output: 7.5 },
      { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', input: 0.75, cachedInput: 0.075, cacheWrite: null, output: 3.75, note: 'Through 31 Dec 2026. From 1 Jan 2027: input 1.50, cached 0.15, output 7.50.' },
      { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', input: 0.3, cachedInput: 0.03, cacheWrite: null, output: 2.5 },
      { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro Preview', input: 2, cachedInput: 0.2, cacheWrite: null, output: 12, note: 'For prompts up to 200K tokens. Over that: input 4.00, cached 0.40, output 18.00.' },
      { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash-Lite', input: 0.25, cachedInput: 0.025, cacheWrite: null, output: 1.5, note: 'Text, image and video input. Audio input costs more.' },
    ],
  },
];
