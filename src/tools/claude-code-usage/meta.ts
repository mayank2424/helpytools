import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'claude-code-usage',
  added: '2026-12-02',
  name: 'Claude Code usage',
  category: 'ai',
  summary: 'See your Claude Code tokens by day, project and model from the session logs on your Mac, with an estimate at API prices. Nothing is uploaded.',
  keywords: ['claude code', 'tokens', 'usage', 'cost', 'anthropic', 'claude', 'ccusage', 'jsonl', 'ai agent', 'cache', 'spend'],
  accepts: ['.jsonl'],
  wave: 3,
  steps: [
    'Choose the ~/.claude/projects folder (press Cmd Shift . in the picker to see hidden folders), or drop .jsonl logs.',
    'A background worker reads every session log on your device.',
    'Read your tokens by day, project, model and session, and save the statement.',
  ],
  faq: [
    { q: 'Is my code or chat sent anywhere?', a: 'No. The logs are read in this browser tab, only the token counts are kept, and nothing leaves your device.' },
    { q: 'Why is the cost only an estimate?', a: 'It multiplies your token counts by Anthropic\'s published API prices. On a Pro or Max plan you pay the plan price instead, and models or modes without a verified price are left out and listed.' },
    { q: 'Why are some log lines skipped?', a: 'Claude Code writes the same API response once per content block. The page counts each response once, keeping its largest usage numbers, and ignores lines it does not recognise.' },
  ],
  browsers: { needs: 'showDirectoryPicker', note: 'Fastest in Chrome and Edge. Safari and Firefox list every file in the folder first.' },
};
