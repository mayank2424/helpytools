import { describe, it, expect } from 'vitest';
import { escapeString, unescapeString } from './logic';

const S = 'He said "hi"\n\tit\'s 5\\6 <b>&</b> café';

describe('string escape', () => {
  it('JSON', () => {
    expect(escapeString(S, 'json')).toBe('He said \\"hi\\"\\n\\tit\'s 5\\\\6 <b>&</b> café');
    expect(escapeString('café', 'json', { asciiOnly: true })).toBe('caf\\u00e9');
    expect(unescapeString(escapeString(S, 'json'), 'json')).toBe(S);
    expect(() => unescapeString('say "hi"', 'json')).toThrow('There is an unescaped double quote.');
  });
  it('JavaScript', () => {
    expect(escapeString(S, 'js')).toBe('He said \\"hi\\"\\n\\tit\\\'s 5\\\\6 <b>&</b> café');
    expect(escapeString('`${x}` 😀 ', 'js', { asciiOnly: true })).toBe('\\`\\${x}\\` \\u{1F600}\\u2028');
    expect(unescapeString('\\x41\\u00e9\\u{1F600}\\q\\0', 'js')).toBe('Aé😀q\0');
    expect(unescapeString(escapeString(S, 'js'), 'js')).toBe(S);
    expect(() => unescapeString('abc\\', 'js')).toThrow('lone backslash');
    expect(() => unescapeString('\\u12', 'js')).toThrow('Invalid \\u escape at position 1');
  });
  it('HTML and URL', () => {
    expect(escapeString('<a href="x">it\'s</a>', 'html')).toBe('&lt;a href=&quot;x&quot;&gt;it&#39;s&lt;/a&gt;');
    expect(unescapeString('&lt;b&gt; &eacute;', 'html')).toBe('<b> é');
    expect(escapeString('a b&c/d', 'url')).toBe('a%20b%26c%2Fd');
    expect(unescapeString('a%20b', 'url')).toBe('a b');
    expect(() => unescapeString('50%', 'url')).toThrow('Broken percent sign');
  });
  it('CSV', () => {
    expect(escapeString('plain', 'csv')).toBe('plain');
    expect(escapeString('Smith, "Jo"', 'csv')).toBe('"Smith, ""Jo"""');
    expect(escapeString('plain', 'csv', { csvAlways: true })).toBe('"plain"');
    expect(unescapeString('"Smith, ""Jo"""', 'csv')).toBe('Smith, "Jo"');
    expect(() => unescapeString('"a"b"', 'csv')).toThrow('must be doubled');
  });
  it('Regex', () => {
    expect(escapeString('1+1=2? (yes) [a-z] $5.00 /path/', 'regex')).toBe('1\\+1=2\\? \\(yes\\) \\[a-z\\] \\$5\\.00 \\/path\\/');
    expect(new RegExp(escapeString('a.b*c', 'regex')).test('a.b*c')).toBe(true);
    expect(unescapeString('\\(a\\.b\\)', 'regex')).toBe('(a.b)');
  });
});
