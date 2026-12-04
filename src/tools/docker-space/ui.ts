import type { ToolContext } from '../../kit/types';
import { h } from '../../kit/dom';
import { css, commandGuide, sources, prose, p, code, CLEANER_LINE } from '../diskdebt/mackit';
import { DOCKER_ITEMS, PRUNE_TABLE } from './logic';

export function mount(root: HTMLElement, _ctx: ToolContext) {
  root.append(
    css('docker-space'),
    h('section', { class: 'panel stack' },
      h('h2', { class: 'mk-h2' }, 'Why deleting images does not shrink Docker.raw'),
      prose(
        'Docker Desktop for Mac keeps every image, container and volume inside one large disk image file, Docker.raw. Finder shows the maximum size that file is allowed to grow to, not what it really uses, so the number in Finder barely moves when you delete things.',
        p('Two checks tell the real story: ', code('docker system df'), ' shows what Docker is using inside, and ', code('ls -klsh'), ' on Docker.raw shows how much of your Mac\'s disk the file really takes.'),
        'Deleting images, containers and build cache frees space inside the disk image, and Docker hands it back to the Mac afterwards. Docker notes this can take a few minutes.',
      )),
    h('section', { class: 'stack', 'aria-labelledby': 'dk-what' },
      h('h2', { class: 'mk-h3', id: 'dk-what' }, 'What each command removes'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, h('th', null, 'Command'), h('th', null, 'Removes'))),
        h('tbody', null, PRUNE_TABLE.map(([c, w]) => h('tr', null, h('td', { class: 'mono', style: 'white-space:nowrap;font-size:13px' }, c), h('td', null, w))))))),
    commandGuide({
      items: DOCKER_ITEMS.map((i) => ({ ...i, body: i.text })),
      listLabel: 'Docker space items',
      actLabel: 'Clean up',
      measurePreamble: ['# Measure first. These commands only read. Docker Desktop must be running.'],
      actPreamble: ['# Each prune asks for confirmation before it deletes anything.'],
    }),
    h('section', { class: 'panel stack', 'aria-labelledby': 'dk-set' },
      h('h2', { class: 'mk-h3', id: 'dk-set' }, 'The Docker Desktop setting'),
      prose(
        'In Docker Desktop, open Settings > Resources > Advanced. The disk image location is there, along with the limit on how big it can grow (called Disk usage limit in current versions, Disk image size in older ones).',
        'Lowering the limit is not a gentle option: Docker\'s FAQ warns that reducing the maximum size deletes the disk image, so all containers and images are lost.',
        'Troubleshoot > Clean up data goes further still: it destroys all local containers and images and keeps your settings.',
      )),
    h('p', { class: 'notice' }, CLEANER_LINE),
    sources([
      { label: 'Docker Desktop for Mac FAQ (disk image, reclaiming space)', href: 'https://docs.docker.com/desktop/troubleshoot-and-support/faqs/macfaqs/' },
      { label: 'Docker Desktop settings (Resources, Advanced)', href: 'https://docs.docker.com/desktop/settings-and-maintenance/settings/' },
      { label: 'Docker Desktop troubleshoot menu (Clean up data)', href: 'https://docs.docker.com/desktop/troubleshoot-and-support/troubleshoot/' },
      { label: 'docker system prune reference', href: 'https://docs.docker.com/reference/cli/docker/system/prune/' },
      { label: 'docker builder prune reference', href: 'https://docs.docker.com/reference/cli/docker/builder/prune/' },
      { label: 'docker system df reference', href: 'https://docs.docker.com/reference/cli/docker/system/df/' },
    ]),
  );
}
