import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'prompt-template-filler',
  added: '2026-12-04',
  name: 'Prompt template filler',
  category: 'ai',
  summary: 'Fill one prompt template with {{variables}} from every row of a CSV, JSON or JSONL file and download the prompts as JSONL, text or a ZIP.',
  keywords: ['prompt batch', 'mail merge', 'template', 'variables', 'csv to prompts', 'jsonl', 'bulk prompts', 'eval set', 'llm', 'batch api'],
  accepts: ['.csv', '.tsv', '.json', '.jsonl', 'text/csv', 'application/json'],
  wave: 3,
  steps: [
    'Write a template with {{column}} variables.',
    'Paste or open a CSV with a header line, a JSON array of objects, or JSON Lines.',
    'Check the preview and download one prompt per row as JSONL, text or a ZIP of files.',
  ],
  faq: [
    { q: 'How are columns matched to variables?', a: 'By exact name: {{city}} takes the value of the city column (or the "city" key in JSON). Names are case-sensitive. Variables with no matching column stay as they are and are listed in a warning.' },
    { q: 'What does the JSONL look like?', a: 'One line per row: {"id": "1", "prompt": "..."}. Pick an id column to use your own ids instead of row numbers. Reshape it for your provider\'s batch format if needed.' },
    { q: 'Is my data uploaded?', a: 'No. Everything is filled in this tab; nothing leaves your device.' },
  ],
};
