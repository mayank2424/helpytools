import { describe, it, expect } from 'vitest';
import { encode, decode, NAMED } from './logic';

describe('html entities', () => {
  it('has the full HTML 4 table', () => {
    expect(NAMED.size).toBe(253);
    expect(NAMED.get('nbsp')).toBe(160);
    expect(NAMED.get('yuml')).toBe(255);
    expect(NAMED.get('Omega')).toBe(937);
    expect(NAMED.get('Sigma')).toBe(931);
    expect(NAMED.get('sigmaf')).toBe(962);
    expect(NAMED.get('omega')).toBe(969);
    expect(NAMED.get('euro')).toBe(8364);
  });
  it('encodes the essentials only by default', () => {
    expect(encode('<a href="x">Tom & Jerry\'s café</a>')).toBe('&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s café&lt;/a&gt;');
  });
  it('encodes non ASCII in three styles', () => {
    expect(encode('café © 😀', { nonAscii: true, style: 'named' })).toBe('caf&eacute; &copy; &#x1F600;');
    expect(encode('café 😀', { nonAscii: true, style: 'decimal' })).toBe('caf&#233; &#128512;');
    expect(encode('café', { nonAscii: true, style: 'hex' })).toBe('caf&#xE9;');
  });
  it('decodes named and numeric, keeps unknown', () => {
    expect(decode('&lt;p&gt;caf&eacute; &#233; &#xE9; &#x1F600; &euro;&nbsp;5 &mdash;&lt;/p&gt;')).toEqual({ text: '<p>café é é 😀 \u20AC\u00A05 \u2014</p>', unknown: [] });
    expect(decode('a &bogus; b &amp c')).toEqual({ text: 'a &bogus; b &amp c', unknown: ['&bogus;'] });
    expect(decode('&#0; &#x110000;').text).toBe('� �');
  });
  it('round trips', () => {
    const s = 'Ünïcødé <tags> & "quotes" \u2013 \u03A9';
    expect(decode(encode(s, { nonAscii: true, style: 'named' })).text).toBe(s);
  });
});
