import { describe, it, expect } from 'vitest';
import { bytesToBase64, base64ToBytes, snippets, parseBase64Image } from './logic';

const PNG1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

describe('base64', () => {
  it('round trips bytes', () => {
    const b = new Uint8Array(70000).map((_, i) => i % 251);
    expect(base64ToBytes(bytesToBase64(b))).toEqual(b);
    expect(bytesToBase64(new Uint8Array([1, 2, 3]))).toBe('AQID');
  });
  it('builds snippets', () => {
    const s = snippets('data:image/png;base64,AAAA', 'My "logo"');
    expect(s.base64).toBe('AAAA');
    expect(s.css).toBe('background-image: url("data:image/png;base64,AAAA");');
    expect(s.html).toBe('<img src="data:image/png;base64,AAAA" alt="My &quot;logo&quot;">');
    expect(s.markdown).toBe('![My "logo"](data:image/png;base64,AAAA)');
  });
  it('parses data URLs, raw Base64 and wrapped forms', () => {
    for (const t of [`data:image/png;base64,${PNG1}`, PNG1, `url("data:image/png;base64,${PNG1}")`, `<img src="data:image/png;base64,${PNG1}">`, PNG1.replace(/=+$/, '')]) {
      const r = parseBase64Image(t);
      expect(r.ok && r.ext, t.slice(0, 30)).toBe('png');
    }
    const svg = parseBase64Image('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E');
    expect(svg.ok && svg.ext).toBe('svg');
  });
  it('explains bad input', () => {
    expect(parseBase64Image('')).toEqual({ ok: false, error: 'Paste a data URL or Base64 text.' });
    expect(parseBase64Image('hello world!!').ok).toBe(false);
    const notImg = parseBase64Image(bytesToBase64(new TextEncoder().encode('just some text here')));
    expect(!notImg.ok && notImg.error).toContain('not an image');
  });
});
