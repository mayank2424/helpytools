import { describe, it, expect } from 'vitest';
import { gfmTableRows } from './logic';
import { htmlToMarkdown } from './turndown';

describe('GitHub tables', () => {
  it('pads and aligns columns, escapes pipes', () => {
    expect(gfmTableRows([['Name', 'Qty'], ['Pen', '12'], ['a|b', '3']], ['left', 'right'])).toEqual([
      '| Name | Qty |',
      '| :--- | --: |',
      '| Pen  |  12 |',
      '| a\\|b |   3 |',
    ]);
    expect(gfmTableRows([['A', 'B'], ['1']], [null, 'center'], false)).toEqual(['| A | B |', '| --- | :-: |', '| 1 |  |']);
  });
  it('converts HTML with tables, task lists and strikethrough', async () => {
    const md = await htmlToMarkdown('<h1>Hi</h1><p><strong>b</strong> <del>x</del></p><ul><li><input type="checkbox" checked> done</li></ul><table><tr><th>A</th><th align="right">B</th></tr><tr><td>1</td><td>2</td></tr></table><script>x()</script>');
    expect(md).toBe('# Hi\n\n**b** ~~x~~\n\n-   [x] done\n\n| A   |   B |\n| --- | --: |\n| 1   |   2 |\n');
  });
});
