import type { ToolMeta } from '../../kit/types';

/** Preset of token-counter: Token counter starting with the GPT-4o tokenizer. */
export const meta: ToolMeta = {
  slug: 'tokenizer-visualizer',
  added: '2026-12-04',
  name: 'Tokenizer visualizer',
  category: 'ai',
  base: 'token-counter',
  preset: { tokenizer: 'Xenova/gpt-4o' },
  summary: 'See how a GPT tokenizer splits your text: every token shown as a coloured block, with the exact token count.',
  keywords: ['tokenizer visualizer', 'tokenizer playground', 'see tokens', 'gpt tokenizer', 'tiktoken online', 'o200k_base'],
  wave: 1,
  steps: [
    'Download the GPT-4o tokenizer once when asked, or pick another tokenizer.',
    'Paste or type your text, or open a text file.',
    'Read the coloured blocks: each one is a token. Hover a block when a character takes more than one token.',
  ],
  faq: [
    { q: 'Which tokenizers can I see?', a: 'OpenAI\'s o200k_base (GPT-4o) and cl100k_base (GPT-4), and the Claude legacy tokenizer that Anthropic published for older Claude models. Current Claude models use a tokenizer that is not public.' },
    { q: 'Why do some characters take several tokens?', a: 'Tokenizers work on bytes. An emoji or a letter from a less common script can need several bytes, and if those bytes are not a known token they are split across several.' },
    { q: 'Is my text uploaded?', a: 'No. Tokenizing runs in a worker in this tab. Only the tokenizer files are downloaded, from HelpyTools itself.' },
  ],
};
