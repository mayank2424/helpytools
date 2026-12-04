import { describe, it, expect } from 'vitest';
import { XCODE_ITEMS } from './logic';

describe('xcode space items', () => {
  it('has unique ids and both kinds of commands where it should', () => {
    const ids = XCODE_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of XCODE_ITEMS) expect(i.measure.length, i.id).toBeGreaterThan(0);
  });
  it('quotes every path (iOS DeviceSupport has a space)', () => {
    const ds = XCODE_ITEMS.find((i) => i.id === 'devsupport')!;
    expect(ds.measure[0]).toBe('du -sh "$HOME/Library/Developer/Xcode/iOS DeviceSupport"/* 2>/dev/null');
    expect(ds.act.at(-1)).toBe('# rm -rf "$HOME/Library/Developer/Xcode/iOS DeviceSupport/VERSION"');
  });
  it('uses the simctl commands from xcrun simctl help', () => {
    expect(XCODE_ITEMS.find((i) => i.id === 'sims')!.act).toEqual(['xcrun simctl delete unavailable']);
    expect(XCODE_ITEMS.find((i) => i.id === 'runtimes')!.act).toContain('xcrun simctl runtime delete --notUsedSinceDays 90 --dry-run');
  });
  it('never offers rm for archives or simulator data', () => {
    for (const id of ['archives', 'coresim']) expect(XCODE_ITEMS.find((i) => i.id === id)!.act.join('\n')).not.toMatch(/\brm\b/);
  });
});
