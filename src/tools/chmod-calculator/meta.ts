import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'chmod-calculator',
  added: '2026-12-02',
  name: 'Chmod calculator',
  category: 'dev',
  summary: 'Tick read, write and execute boxes or type 755 or rwxr-xr-x, and get the matching octal, symbolic and chmod command, explained.',
  keywords: ['chmod', 'chmod calculator', 'file permissions', 'unix permissions', 'linux permissions', '755', '644', '777', 'octal permissions', 'rwx', 'setuid', 'sticky bit', 'permission calculator'],
  wave: 1,
  steps: [
    'Tick the boxes for owner, group and others, or type an octal mode like 755 or a symbolic one like rwxr-xr-x.',
    'Every other form updates at once, with a plain explanation of who can do what.',
    'Copy the chmod command you need.',
  ],
  faq: [
    { q: 'What do the digits in 755 mean?', a: 'Each digit is one class: owner, group, then others. Read is 4, write is 2 and execute is 1, added together. So 7 is read, write and execute, and 5 is read and execute.' },
    { q: 'What is the fourth digit, as in 4755?', a: 'It holds the special bits: 4 is setuid, 2 is setgid and 1 is the sticky bit. In ls -l they show as s or t in place of x, in capitals when the matching execute bit is off.' },
    { q: 'Which mode should I use?', a: 'Common choices are 644 for regular files, 755 for scripts and directories, 600 for private files such as SSH keys, and 700 for private directories. Avoid 777, which lets anyone change the file.' },
  ],
};
