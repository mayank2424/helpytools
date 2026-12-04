import { describe, it, expect } from 'vitest';
import { describeChanges } from './logic';
import { moveItem } from '../merge-pdf/shared/sortable';

describe('organize', () => {
  it('counts the changes', () => {
    const items = [{ page: 2, rotation: 0 }, { page: 1, rotation: 90 }, { page: 0, rotation: 0 }, { page: 1, rotation: 0 }];
    expect(describeChanges(items, 3)).toEqual({ moved: 3, rotated: 1, blanks: 1, removed: 1, duplicates: 1 });
  });
  it('moves items inside a list', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });
});
