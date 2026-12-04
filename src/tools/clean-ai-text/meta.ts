import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'clean-ai-text',
  added: '2026-12-02',
  name: 'Clean AI text',
  category: 'text',
  summary: 'Fix text pasted from ChatGPT, Claude and terminals: show and remove hidden characters, rejoin broken lines, fix quotes, spaces and Markdown.',
  keywords: ['chatgpt text cleaner', 'remove hidden characters', 'zero width space', 'unwrap lines', 'fix line breaks', 'claude code copy', 'terminal paste', 'smart quotes', 'strip markdown', 'non-breaking space', 'ai watermark'],
  accepts: ['.txt', '.md', 'text/plain', 'text/markdown'],
  wave: 1,
  related: 'unwrap',
  steps: [
    'Paste text copied from an AI chat, a coding agent or a terminal.',
    'See which hidden characters were found, and choose what to fix: line breaks, quotes, spaces, Markdown.',
    'Copy the clean text or download it.',
  ],
  faq: [
    { q: 'What hidden characters does it find?', a: 'Zero width spaces and joiners, byte order marks, soft hyphens, direction marks and overrides, invisible tag characters, control characters and terminal colour codes. Joiners inside emoji such as family emoji are kept so they still display.' },
    { q: 'How does it know which line breaks to rejoin?', a: 'Text copied from a terminal or a fixed-width window is broken at the window edge. A line is joined to the next only when the next line\'s first word would not have fitted on it, so short lines, lists, headings, tables, quotes and code blocks keep their breaks. Choose "Join every paragraph" to join all lines inside a paragraph.' },
    { q: 'Do AI tools add invisible watermarks?', a: 'Hidden characters in copied text usually come from the page or terminal rather than from the model, but whatever their source, this tool shows each kind and how many were found, then removes them.' },
    { q: 'Can it turn straight quotes back into curly ones?', a: 'Yes. Choose curly quotes and it converts straight quotes and apostrophes to typographic ones, leaving code blocks and inline code alone.' },
  ],
};
