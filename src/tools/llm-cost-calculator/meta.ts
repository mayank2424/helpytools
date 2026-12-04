import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'llm-cost-calculator',
  added: '2026-12-04',
  name: 'LLM API cost calculator',
  category: 'ai',
  summary: 'Work out what an LLM API costs per call, day and month across Claude, GPT and Gemini models, with prompt caching, from official prices you can edit.',
  keywords: ['llm pricing', 'api cost', 'token cost', 'claude price', 'openai price', 'gemini price', 'prompt caching', 'budget', 'per million tokens', 'calculator'],
  wave: 3,
  steps: [
    'Enter tokens in and out per call, any cached tokens, and how many calls a day.',
    'Tick the models to compare.',
    'Read the cost per call, day, month and year, cheapest first. Edit any price if yours differs.',
  ],
  faq: [
    { q: 'Where do the prices come from?', a: 'Only from each provider\'s official pricing page (Anthropic, OpenAI and Google), checked on 4 Dec 2026. Each source is linked at the bottom of the page with that date. Models whose price could not be confirmed there are left out.' },
    { q: 'How is caching counted?', a: 'Cached reads and cache writes are part of your input tokens. Cached reads are charged at the cached input price, writes at the cache write price where the provider lists one, and the rest at the normal input price.' },
    { q: 'What is not included?', a: 'Batch discounts, long-context surcharges, regional or data residency multipliers, taxes, cache storage fees and tool fees such as web search. Edit the prices if your contract differs.' },
  ],
};
