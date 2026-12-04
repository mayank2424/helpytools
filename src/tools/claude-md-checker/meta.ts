import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'claude-md-checker',
  added: '2026-12-02',
  name: 'CLAUDE.md checker',
  category: 'ai',
  summary: 'Lint CLAUDE.md and AGENTS.md files for length, structure, duplicated or contradicting rules, vague wording, secrets and links to check.',
  keywords: ['claude.md', 'agents.md', 'lint', 'claude code', 'codex', 'cursor rules', 'ai agent', 'instructions', 'prompt', 'memory file', 'tokens'],
  accepts: ['.md', 'text/markdown'],
  wave: 3,
  steps: [
    'Paste your CLAUDE.md or AGENTS.md, or open the file.',
    'Read the findings, each with the reason it matters and the lines it points to.',
    'Click a line number to jump there, fix it, and watch the list update.',
  ],
  faq: [
    { q: 'How are tokens counted?', a: 'They are estimated at about 4 characters per token. The browser has no exact Claude tokenizer, so treat the number as a guide to size, not a bill.' },
    { q: 'How does it find contradictions?', a: 'It looks for pairs of rules where one says always or use and the other says never or avoid, and both share the same key words. It is a heuristic, so read each pair yourself.' },
    { q: 'Is my file uploaded?', a: 'No. It is checked in this browser tab and never leaves your device.' },
  ],
};
