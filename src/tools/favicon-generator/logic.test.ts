import { describe, it, expect } from 'vitest';
import { webManifest, htmlSnippet, checkLetters, cornerRadius, PNG_FILES } from './logic';

describe('favicon logic', () => {
  it('writes a valid manifest', () => {
    const m = JSON.parse(webManifest('fnrow tools', '#1b1a17', '#ffffff'));
    expect(m.short_name).toBe('fnrow tools');
    expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512']);
    expect(m.theme_color).toBe('#1b1a17');
  });
  it('writes the HTML snippet', () => {
    const s = htmlSnippet(false, '#000000');
    expect(s).toContain('<link rel="icon" href="/favicon.ico" sizes="48x48">');
    expect(s).toContain('apple-touch-icon.png');
    expect(htmlSnippet(true, '#000000')).toContain('favicon.svg');
  });
  it('checks letters', () => {
    expect(checkLetters('F')).toBeNull();
    expect(checkLetters('abc')).toBeNull();
    expect(checkLetters('abcd')).toContain('at most three');
    expect(checkLetters(' ')).toContain('Type one');
    expect(checkLetters('\u{1F600}')).toContain('Emoji');
  });
  it('sizes and radii', () => {
    expect(PNG_FILES.map((p) => p.size)).toEqual([16, 32, 180, 192, 512]);
    expect(cornerRadius('rounded', 512)).toBe(102);
    expect(cornerRadius('circle', 32)).toBe(16);
  });
});
