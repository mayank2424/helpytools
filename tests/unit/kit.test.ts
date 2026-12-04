import { describe, it, expect } from 'vitest';
import { formatBytes, formatDuration, sizeChange, formatClock } from '../../src/kit/format';
import { matchesAccept, renameExt, uniqueNames, extOf } from '../../src/kit/files';
import { parseSteps, readChain, compatible, stepUrl } from '../../src/kit/chain';
import { slotForKey, keyLabel } from '../../src/kit/row';
import { trayAdd, trayList, trayClear, trayRemove } from '../../src/kit/tray';

describe('format', () => {
  it('bytes in base 1000', () => {
    expect(formatBytes(0)).toBe('0 bytes');
    expect(formatBytes(1)).toBe('1 byte');
    expect(formatBytes(999)).toBe('999 bytes');
    expect(formatBytes(1500)).toBe('1.5 KB');
    expect(formatBytes(2_340_000)).toBe('2.3 MB');
    expect(formatBytes(150_000_000)).toBe('150 MB');
    expect(formatBytes(4_200_000_000)).toBe('4.2 GB');
  });
  it('durations', () => {
    expect(formatDuration(250)).toBe('250 ms');
    expect(formatDuration(1234)).toBe('1.2 s');
    expect(formatDuration(75_000)).toBe('1 min 15 s');
    expect(formatDuration(3_723_000)).toBe('1 h 2 min');
  });
  it('clock and size change', () => {
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(3723)).toBe('1:02:03');
    expect(sizeChange(1000, 400)).toBe('60% smaller');
    expect(sizeChange(1000, 1200)).toBe('20% larger');
  });
});

describe('files', () => {
  it('matches mime, wildcard and extension', () => {
    expect(matchesAccept({ name: 'a.PDF', type: '' }, ['application/pdf'])).toBe(true);
    expect(matchesAccept({ name: 'IMG_1.HEIC', type: '' }, ['.heic'])).toBe(true);
    expect(matchesAccept({ name: 'x.png', type: 'image/png' }, ['image/*'])).toBe(true);
    expect(matchesAccept({ name: 'x.txt', type: 'text/plain' }, ['image/*'])).toBe(false);
    expect(matchesAccept({ name: 'x.bin' }, undefined)).toBe(true);
  });
  it('names', () => {
    expect(renameExt('photo.heic', 'jpg')).toBe('photo.jpg');
    expect(renameExt('a.b.pdf', '.pdf', '-merged')).toBe('a.b-merged.pdf');
    expect(uniqueNames(['a.png', 'a.png', 'A.png', 'b'])).toEqual(['a.png', 'a (2).png', 'A (3).png', 'b']);
    expect(extOf('noext')).toBe('');
  });
});

describe('chain', () => {
  it('parses and bounds steps', () => {
    expect(parseSteps('heic-to-jpg, Resize-Image,bad slug,../x')).toEqual(['heic-to-jpg', 'resize-image']);
    expect(readChain('?chain=a,b,c&step=9')).toEqual({ steps: ['a', 'b', 'c'], index: 2 });
    expect(readChain('?x=1')).toBeNull();
    expect(stepUrl(['a', 'b'], 1)).toBe('/b?chain=a,b&step=1');
  });
  it('compatibility', () => {
    expect(compatible(['image/jpeg'], ['image/*'])).toBe(true);
    expect(compatible(['application/pdf'], ['image/*'])).toBe(false);
  });
});

describe('kit keys', () => {
  const ev = (key: string, extra: Partial<KeyboardEvent> = {}) => ({ key, metaKey: false, ctrlKey: false, altKey: false, target: document.body, ...extra }) as KeyboardEvent;
  it('maps 1 to 9 and ignores everything else, modifiers and fields', () => {
    expect(slotForKey(ev('1'))).toBe(0);
    expect(slotForKey(ev('9'))).toBe(8);
    expect(slotForKey(ev('0'))).toBeNull();
    expect(slotForKey(ev('F1'))).toBeNull();
    expect(slotForKey(ev('1', { metaKey: true }))).toBeNull();
    expect(slotForKey(ev('1', { altKey: true }))).toBeNull();
    for (const tag of ['input', 'textarea', 'select']) expect(slotForKey(ev('1', { target: document.createElement(tag) }))).toBeNull();
    const editable = document.createElement('div'); editable.contentEditable = 'true'; document.body.append(editable);
    expect(slotForKey(ev('1', { target: editable }))).toBeNull();
    editable.remove();
  });
  it('labels slots with their number key', () => {
    expect(keyLabel(0)).toBe('1');
    expect(keyLabel(8)).toBe('9');
  });
});

describe('tray', () => {
  it('round-trips files', async () => {
    await trayClear();
    const [it1] = await trayAdd([new File(['abc'], 'a.txt', { type: 'text/plain' })]);
    await trayAdd([new File(['de'], 'b.txt', { type: 'text/plain' })]);
    const list = await trayList();
    expect(list.map((i) => i.file.name)).toEqual(['a.txt', 'b.txt']);
    expect(await list[0].file.text()).toBe('abc');
    await trayRemove(it1.id);
    expect((await trayList()).length).toBe(1);
  });
});
