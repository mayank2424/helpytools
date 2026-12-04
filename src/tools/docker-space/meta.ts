import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'docker-space',
  added: '2026-12-02',
  name: 'Docker space on Mac',
  category: 'mac',
  summary: 'Why deleting Docker images does not shrink Docker.raw on a Mac, what each prune command removes, and a builder for the commands that free space.',
  keywords: ['docker.raw', 'docker disk', 'docker prune', 'docker system df', 'docker desktop storage', 'free space', 'images', 'build cache', 'volumes', 'mac'],
  wave: 3,
  related: 'cleaner',
  steps: [
    'Read why Finder shows Docker.raw at its maximum size, not what it uses.',
    'Tick what you want to clear and copy the Measure commands first.',
    'Switch to Clean up, run the prunes, and give Docker a few minutes to hand the space back.',
  ],
  faq: [
    { q: 'Why is Docker.raw still 64 GB after I deleted everything?', a: 'Finder shows the maximum size of the disk image. ls -klsh shows what it really takes on disk, which drops after you delete images; Docker says that can take a few minutes.' },
    { q: 'Will docker system prune delete my volumes?', a: 'Not by default. Docker\'s reference says volumes are not removed unless you add --volumes, which prunes anonymous volumes.' },
    { q: 'Should I lower the disk limit in Settings?', a: 'Only if you are fine losing everything: Docker\'s FAQ warns that reducing the maximum size deletes the disk image with all containers and images.' },
  ],
};
