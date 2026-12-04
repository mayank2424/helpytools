import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'skill-md-validator',
  added: '2026-12-02',
  name: 'SKILL.md validator',
  category: 'ai',
  summary: 'Check an Agent Skill folder or SKILL.md against Anthropic\'s documented rules: frontmatter, name and description limits, files it mentions, and size.',
  keywords: ['skill.md', 'agent skills', 'claude skills', 'frontmatter', 'validate', 'lint', 'anthropic', 'claude code', 'yaml', 'skill'],
  accepts: ['.md', 'text/markdown'],
  wave: 3,
  steps: [
    'Choose the skill folder, drop SKILL.md, or paste it.',
    'Read each check: the documented rules first, then the best-practice hints.',
    'Fix what fails; edits in the box are checked again as you type.',
  ],
  faq: [
    { q: 'Which rules does it check?', a: 'Anthropic\'s: name and description are required, name is at most 64 characters of lowercase letters, numbers and hyphens without "anthropic" or "claude", description is at most 1,024 characters with no XML tags. From the Agent Skills spec: no leading, trailing or double hyphens and name matching the folder.' },
    { q: 'What are the hints?', a: 'Suggestions from Anthropic\'s best practices, like keeping the body under 500 lines and writing the description in the third person with when to use the skill. They are not errors.' },
    { q: 'Is my skill uploaded?', a: 'No. The folder is read in your browser and nothing leaves your device.' },
  ],
};
