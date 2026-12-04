// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getFavs, isFav, toggleFav, FAV_MAX, onFavsChange } from '../../src/kit/favs';

describe('favourites', () => {
  beforeEach(() => localStorage.clear());

  it('starts empty and toggles a tool on and off, newest first', () => {
    expect(getFavs()).toEqual([]);
    expect(toggleFav('merge-pdf')).toBe(true);
    expect(toggleFav('compress-image')).toBe(true);
    expect(getFavs()).toEqual(['compress-image', 'merge-pdf']);
    expect(isFav('merge-pdf')).toBe(true);
    expect(toggleFav('merge-pdf')).toBe(false);
    expect(getFavs()).toEqual(['compress-image']);
  });

  it('ignores corrupt or hostile storage', () => {
    localStorage.setItem('helpytools:favs', '{nope');
    expect(getFavs()).toEqual([]);
    localStorage.setItem('helpytools:favs', JSON.stringify(['ok-tool', 42, '../x', '<script>', 'ok-tool']));
    expect(getFavs()).toEqual(['ok-tool']);
  });

  it('keeps at most FAV_MAX and tells listeners', () => {
    const fn = vi.fn();
    const off = onFavsChange(fn);
    for (let i = 0; i < FAV_MAX + 5; i++) toggleFav(`tool-${i}`);
    expect(getFavs()).toHaveLength(FAV_MAX);
    expect(getFavs()[0]).toBe(`tool-${FAV_MAX + 4}`);
    expect(fn).toHaveBeenCalled();
    off();
  });
});
