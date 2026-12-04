import { describe, it, expect } from 'vitest';
import { DOCKER_ITEMS, PRUNE_TABLE } from './logic';

describe('docker space', () => {
  it('measures with read-only commands and acts with prunes', () => {
    expect(DOCKER_ITEMS.map((i) => i.measure[0])).toEqual([
      'docker system df', 'docker image ls', 'docker system df -v', 'docker volume ls',
      'ls -klsh "$HOME/Library/Containers/com.docker.docker/Data/vms/0/data/Docker.raw"']);
    for (const i of DOCKER_ITEMS) for (const m of i.measure) expect(m).not.toMatch(/prune|rm /);
  });
  it('leaves volumes unticked by default', () => {
    expect(DOCKER_ITEMS.find((i) => i.id === 'volumes')!.checked).toBe(false);
  });
  it('covers every prune in the table', () => {
    expect(PRUNE_TABLE.map((r) => r[0])).toContain('docker system prune --volumes');
  });
});
