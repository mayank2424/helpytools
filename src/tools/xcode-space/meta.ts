import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'xcode-space',
  added: '2026-12-02',
  name: 'Xcode space',
  category: 'mac',
  summary: 'What DerivedData, Archives, iOS DeviceSupport, simulators and caches are, which are safe to clear, and the Terminal commands to do it.',
  keywords: ['deriveddata', 'xcode storage', 'simulator', 'simctl', 'device support', 'archives', 'clear xcode cache', 'free space', 'developer folder', 'ios'],
  wave: 3,
  related: 'cleaner',
  steps: [
    'Read what each Xcode folder holds and whether it is safe to clear.',
    'Tick the ones you want and copy the Measure commands into Terminal.',
    'Quit Xcode, then switch to Clear and run the commands you are happy with.',
  ],
  faq: [
    { q: 'Is deleting DerivedData safe?', a: 'Yes. It holds indexes, logs and build products that Xcode creates again. The cost is a slower next build and a fresh index of each project.' },
    { q: 'Should I delete Archives?', a: 'Only for versions you no longer support. An archive keeps the debug symbols you need to read crash reports from the build you shipped.' },
    { q: 'Does this page run the commands?', a: 'No. It only builds text for you to copy. Nothing on your Mac is read or changed by the page.' },
  ],
};
