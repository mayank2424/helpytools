import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'prompt-builder',
  added: '2026-12-04',
  name: 'Prompt builder',
  category: 'ai',
  summary: 'Build a structured prompt from role, task, context, examples, constraints and output format, with {{variables}}, a live preview, token count and saved drafts.',
  keywords: ['prompt template', 'prompt engineering', 'system prompt', 'variables', 'xml tags', 'chatgpt prompt', 'claude prompt', 'prompt generator', 'llm'],
  wave: 3,
  steps: [
    'Fill in the sections you need; empty ones are left out.',
    'Type {{name}} anywhere to add a variable, then give it a value on the right.',
    'Copy the preview, download it as text, Markdown or JSON, or save it as a draft.',
  ],
  faq: [
    { q: 'Markdown, XML tags or plain?', a: 'All three hold the same sections. XML tags such as <context> make section boundaries very clear to a model, which Anthropic\'s prompting guide suggests; Markdown headings read well for people and work with most models.' },
    { q: 'Where are drafts saved?', a: 'In this browser\'s local storage. They are not uploaded or synced. Download as JSON to keep a copy or move it to another device, and open it again here.' },
    { q: 'What happens to variables without a value?', a: 'They stay as {{name}} in the preview, and the count of variables left tells you how many are still open. To fill one template with many rows of values, use the prompt template filler.' },
  ],
};
