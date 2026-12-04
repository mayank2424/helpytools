import { describe, it, expect } from 'vitest';
import { wrapForPreview, countTags } from './logic';

describe('html viewer', () => {
  it('wraps a fragment in a full page with a viewport so it previews like a site', () => {
    const d = wrapForPreview('<h1>Hi</h1>');
    expect(d.startsWith('<!doctype html>')).toBe(true);
    expect(d).toContain('name="viewport"');
    expect(d).toContain('<body><h1>Hi</h1></body>');
  });
  it('leaves a full document alone', () => {
    const full = '<!DOCTYPE html><html><head><title>x</title></head><body>y</body></html>';
    expect(wrapForPreview(full)).toBe(full);
    expect(wrapForPreview('<html><body>z</body></html>')).toBe('<html><body>z</body></html>');
  });
  it('counts elements, ignoring closing tags, comments and doctype', () => {
    expect(countTags('<!doctype html><!-- c --><div><p>a</p><br><img src=x /></div>')).toBe(4);
    expect(countTags('plain text')).toBe(0);
  });
});
