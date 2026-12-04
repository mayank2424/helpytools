import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'context-packer',
  added: '2026-12-04',
  name: 'Context packer',
  category: 'ai',
  summary: 'Turn a code folder into one prompt-ready Markdown or XML text with a file tree and token counts, honouring .gitignore and skipping binaries and lockfiles.',
  keywords: ['repo to prompt', 'codebase to text', 'repomix', 'gitingest', 'context', 'llm', 'folder to markdown', 'prompt', 'tokens', 'gitignore', 'xml'],
  wave: 3,
  steps: [
    'Choose or drop a project folder (or a few files).',
    'Adjust what to leave out: .gitignore, lockfiles, big files, your own patterns.',
    'Copy or download the packed text and paste it into your AI chat.',
  ],
  faq: [
    { q: 'What is left out by default?', a: 'Files your .gitignore files exclude (nested ones too), the .git and node_modules folders, lockfiles like package-lock.json or pnpm-lock.yaml, binary files (images, archives, fonts, media and anything with NUL bytes) and files over 512 KB. You can change each of these.' },
    { q: 'Markdown or XML?', a: 'Both carry the same content. XML tags make the file boundaries very clear to a model, which Anthropic suggests for long documents; Markdown reads nicely for people too. Pick whichever your model or workflow prefers.' },
    { q: 'How are tokens counted?', a: 'By default with an estimate of about 4 characters per token. Pick the GPT-4o, GPT-4 or legacy Claude tokenizer for real counts; they download once and run in your browser.' },
    { q: 'Is my code uploaded?', a: 'No. The folder is read in this tab and nothing leaves your device.' },
  ],
  browsers: { needs: 'folder picker', note: 'Every browser can choose a folder; dropping a folder works in Chrome, Edge, Firefox and Safari.' },
};
