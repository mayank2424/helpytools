import { describe, it, expect } from 'vitest';
import { encode, decode, parseUrl } from './logic';

describe('url encoder', () => {
  it('encodes components and whole URLs', () => {
    expect(encode("Café & tea (50%)!", 'component')).toBe('Caf%C3%A9%20%26%20tea%20%2850%25%29%21');
    expect(encode('a b', 'component', true)).toBe('a+b');
    expect(encode('https://example.com/a b?q=ü&x=1', 'uri')).toBe('https://example.com/a%20b?q=%C3%BC&x=1');
    expect(encode('😀', 'component')).toBe('%F0%9F%98%80');
  });
  it('decodes, with plus as space', () => {
    expect(decode('Caf%C3%A9%20%26%20tea')).toBe('Café & tea');
    expect(decode('a+b%2Bc', true)).toBe('a b+c');
    expect(decode('a+b')).toBe('a+b');
  });
  it('points at broken input', () => {
    expect(() => decode('100%')).toThrow('Broken percent sign at position 4');
    expect(() => decode('ok %E0%A4 done')).toThrow('The bytes %E0%A4 at position 4 are not valid UTF-8 text.');
  });
  it('parses URLs with query params', () => {
    const p = parseUrl('https://user:pw@shop.example.com:8443/cart/items?id=42&tag=a%20b&tag=c#top');
    expect(p.parts).toEqual([
      { label: 'Protocol', value: 'https:' }, { label: 'Username', value: 'user' }, { label: 'Password', value: '(set)' },
      { label: 'Host', value: 'shop.example.com:8443' }, { label: 'Hostname', value: 'shop.example.com' }, { label: 'Port', value: '8443' },
      { label: 'Origin', value: 'https://shop.example.com:8443' }, { label: 'Path', value: '/cart/items' },
      { label: 'Query', value: '?id=42&tag=a%20b&tag=c' }, { label: 'Fragment', value: '#top' },
    ]);
    expect(p.params).toEqual([{ key: 'id', value: '42' }, { key: 'tag', value: 'a b' }, { key: 'tag', value: 'c' }]);
    expect(() => parseUrl('example.com/x')).toThrow('add the scheme at the start');
    expect(() => parseUrl('just words')).toThrow('That is not a full URL.');
  });
});
