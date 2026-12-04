import { describe, it, expect } from 'vitest';
import { Lexer } from 'marked';
import { flattenInline, breakLines, columnWidths, parseDataUrl, decodeEntities } from './logic';

const mono = (t: string) => t.length * 10;

describe('markdown to pdf layout', () => {
  it('flattens inline tokens into styled pieces', () => {
    const tok = new Lexer().lex('**Bold** and *it* with `code` and [a link](https://x.y) &amp; ~~old~~')[0] as { tokens: never[] };
    const p = flattenInline(tok.tokens);
    expect(p.map((x) => [x.text, Object.keys(x.style).filter((k) => (x.style as Record<string, unknown>)[k]).join('+')])).toEqual([
      ['Bold', 'bold'], [' and ', ''], ['it', 'italic'], [' with ', ''], ['code', 'mono'], [' and ', ''], ['a link', 'link'], [' & ', ''], ['old', 'strike'],
    ]);
  });
  it('breaks lines greedily and splits words that are too long', () => {
    const lines = breakLines([{ text: 'aaa bbb ccc dddd', style: {} }], 75, mono);
    expect(lines.map((l) => l.parts.map((p) => p.text).join(''))).toEqual(['aaa bbb', 'ccc', 'dddd']);
    const long = breakLines([{ text: 'abcdefghij', style: {} }], 40, mono);
    expect(long.map((l) => l.parts.map((p) => p.text).join(''))).toEqual(['abcd', 'efgh', 'ij']);
    const br = breakLines([{ text: 'a', style: {} }, { text: '', style: {}, br: true }, { text: 'b', style: {} }], 100, mono);
    expect(br).toHaveLength(2);
  });
  it('shares table width by need', () => {
    expect(columnWidths([50, 50], [20, 20], 200)).toEqual([100, 100]);
    const w = columnWidths([300, 100], [50, 50], 200);
    expect(w[0]).toBeCloseTo(133.33, 2);
    expect(w[1]).toBeCloseTo(66.67, 2);
    expect(columnWidths([300, 300], [150, 250], 200)).toEqual([75, 125]);
  });
  it('reads data URLs and entities', () => {
    expect(parseDataUrl('data:image/png;base64,AAEC')).toEqual({ mime: 'image/png', bytes: new Uint8Array([0, 1, 2]) });
    expect(parseDataUrl('https://x')).toBeNull();
    expect(decodeEntities('&lt;a&gt; &#169; &#x1F600;')).toBe('<a> © 😀');
  });
});
