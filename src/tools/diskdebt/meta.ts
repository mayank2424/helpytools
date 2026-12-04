import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'diskdebt',
  added: '2026-12-02',
  name: 'diskdebt',
  category: 'mac',
  summary: 'Measure how much disk your Mac developer tools hoard, then turn diskdebt --json output into a disk debt statement you can post.',
  keywords: ['disk space', 'mac storage', 'node_modules', 'xcode', 'docker', 'cache', 'disk usage', 'cli', 'developer', 'storage full', 'diskdebt'],
  wave: 3,
  related: 'cleaner',
  steps: [
    'Run diskdebt --json in Terminal. It only reads folder sizes and never deletes anything.',
    'Paste the output here, or press Load a sample to see how it looks.',
    'Save the statement as an image or copy a share link that carries totals only.',
  ],
  faq: [
    { q: 'Does this page see my file names?', a: 'No. It reads only the summary block, which holds totals per ecosystem. The report block, where paths can appear, is ignored and never shown. Nothing is uploaded either way.' },
    { q: 'What is the difference between safe and worth a look?', a: 'Safe to clear means a tool rebuilds it by itself, like caches and DerivedData. Worth a look means it can be rebuilt but you may still want it, like node_modules in an old project, simulators or local AI models.' },
    { q: 'What does a share link contain?', a: 'Only rounded totals in tenths of a GB: the total, the safe part and one number per ecosystem. No paths, project names, user name or Mac name.' },
    { q: 'Can I install diskdebt today?', a: 'Not yet. It is launching soon; the commands on this page will work on launch day. The statement reader works now with any diskdebt JSON.' },
  ],
};
