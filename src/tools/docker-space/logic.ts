/** Docker space: prune commands and what each removes, from Docker's own docs. Data only, no DOM. */
import type { XItem } from '../xcode-space/logic';

export const DOCKER_RAW = '"$HOME/Library/Containers/com.docker.docker/Data/vms/0/data/Docker.raw"';

export const DOCKER_ITEMS: XItem[] = [
  {
    id: 'basic', title: 'Stopped containers, unused networks, dangling images, build cache', level: 'safe', levelText: 'Usually safe',
    path: 'docker system prune',
    text: ['The default prune removes all stopped containers, networks not used by at least one container, dangling images (untagged layers) and unused build cache. Volumes are not removed by default.'],
    measure: ['docker system df'],
    act: ['docker system prune'],
  },
  {
    id: 'images', title: 'Every image no container uses', level: 'look', levelText: 'Worth a look',
    path: 'docker system prune -a',
    text: ['With -a, prune removes all unused images, not just dangling ones: every image without at least one container. You will pull or build them again next time.'],
    measure: ['docker image ls'],
    act: ['docker system prune -a'],
  },
  {
    id: 'cache', title: 'All build cache', level: 'safe', levelText: 'Safe to clear',
    path: 'docker builder prune -a',
    text: ['Removes all unused build cache, not just dangling cache. The next builds run slower until the cache fills again.'],
    measure: ['docker system df -v'],
    act: ['docker builder prune -a'],
  },
  {
    id: 'volumes', title: 'Anonymous volumes', level: 'keep', levelText: 'Can hold data',
    path: 'docker system prune --volumes',
    text: ['Volumes can hold database files and other data you cannot rebuild. --volumes prunes anonymous volumes. Check what is in them first.'],
    measure: ['docker volume ls'],
    act: ['docker system prune --volumes'],
    checked: false,
  },
  {
    id: 'raw', title: 'Give the space back to your Mac', level: 'info', levelText: 'Disk image',
    path: '~/Library/Containers/com.docker.docker/Data/vms/0/data/Docker.raw',
    text: [
      'This is the default location Docker\'s FAQ shows; Settings > Resources > Advanced shows yours. ls -klsh prints the space really used on disk first, then the maximum size Finder shows.',
      'Docker says space is freed only when images are deleted and can take a few minutes to come back to the Mac. Its FAQ gives a command that forces it now.',
    ],
    measure: [`ls -klsh ${DOCKER_RAW}`],
    act: ['docker run --privileged --pid=host docker/desktop-reclaim-space'],
  },
];

/** What each prune removes, quoted closely from Docker's CLI reference. */
export const PRUNE_TABLE: [string, string][] = [
  ['docker system df', 'Only reports disk use: images, containers, local volumes and build cache. Removes nothing.'],
  ['docker system prune', 'All stopped containers, networks not used by at least one container, all dangling images, unused build cache.'],
  ['docker system prune -a', 'The above, plus all unused images (any image without at least one container).'],
  ['docker system prune --volumes', 'The above, plus anonymous volumes.'],
  ['docker builder prune', 'Dangling build cache. Add -a for all unused build cache.'],
];
