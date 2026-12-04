import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'token-counter',
  added: '2026-12-04',
  name: 'Token counter',
  category: 'ai',
  summary: 'Count tokens in text or a file with real GPT-4o, GPT-4 and legacy Claude tokenizers that run in your browser, plus characters, words and a coloured token view.',
  keywords: ['tokens', 'tokenizer', 'tiktoken', 'o200k', 'cl100k', 'gpt-4o', 'claude', 'count tokens', 'llm', 'prompt length', 'context window'],
  accepts: ['.txt', '.md', '.json', '.jsonl', '.csv', '.html', '.xml', '.yaml', '.yml', 'text/plain', 'text/markdown'],
  wave: 3,
  engine: { name: 'a tokenizer', approxMB: 9.7 },
  steps: [
    'Paste text or open a text file.',
    'Pick a tokenizer; the real ones download once (1.8 to 9.7 MB) and then work offline.',
    'Read the counts and the coloured view that shows where each token starts and ends.',
  ],
  faq: [
    { q: 'Which tokenizers are exact?', a: 'The GPT-4o (o200k_base) and GPT-4 (cl100k_base) tokenizers are OpenAI\'s encodings from tiktoken, so counts are exact for models that use them. The Claude legacy tokenizer is the one Anthropic published for older Claude models; current Claude models use a newer tokenizer that is not public, so treat that count as an estimate.' },
    { q: 'Why does the estimate differ from the real count?', a: 'The estimate assumes about 4 characters per token, which holds roughly for English prose. Code, numbers, emoji and many other languages use more tokens per character, so pick a real tokenizer when it matters.' },
    { q: 'Do special tokens count?', a: 'No. Counts are for your text only, without the start or end markers or the message wrapping an API adds around it.' },
    { q: 'Is my text uploaded?', a: 'No. Tokenizing happens in a worker in this tab. Only the tokenizer files are downloaded, from HelpyTools itself.' },
  ],
};
