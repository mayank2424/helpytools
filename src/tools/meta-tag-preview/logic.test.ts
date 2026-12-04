import { describe, it, expect } from 'vitest';
import { extract, checks, resolve, truncate, breadcrumb, domainOf, looksLikeBareUrl, hasAnyTag, canShowImage } from './logic';

const HTML = `<html lang="en"><head><title>Ledger notes: pricing a side project</title>
<meta name="description" content="How I priced a small Mac app, what I got wrong in the first month and the numbers after ninety days.">
<link rel="canonical" href="https://www.example.com/blog/pricing-notes">
<meta property="og:title" content="Pricing a side project">
<meta property="og:image" content="/img/cover.png">
<meta name="twitter:card" content="summary_large_image">
<script>window.bad = 1</script></head><body></body></html>`;

describe('meta tag preview', () => {
  it('extracts tags', () => {
    const t = extract(HTML);
    expect(t.title).toBe('Ledger notes: pricing a side project');
    expect(t.ogTitle).toBe('Pricing a side project');
    expect(t.twCard).toBe('summary_large_image');
    expect(t.canonical).toBe('https://www.example.com/blog/pricing-notes');
    expect(t.lang).toBe('en');
    expect(domainOf(t)).toBe('example.com');
    expect(breadcrumb(t)).toBe('example.com › blog › pricing-notes');
  });
  it('resolves fallbacks per platform', () => {
    const r = resolve(extract(HTML));
    expect(r.x.title).toBe('Pricing a side project');
    expect(r.x.description).toMatch(/^How I priced/);
    expect(r.google.title).toBe('Ledger notes: pricing a side project');
    expect(r.og.site).toBe('example.com');
  });
  it('lists missing and problem tags', () => {
    const c = checks(extract(HTML));
    const by = (tag: string) => c.find((x) => x.tag === tag)!;
    expect(by('og:description').level).toBe('missing');
    expect(by('og:url').level).toBe('missing');
    expect(by('og:image').level).toBe('warn');
    expect(by('twitter:card').level).toBe('ok');
    expect(by('<title>')).toMatchObject({ level: 'ok', note: '36 characters.' });
    expect(by('viewport').level).toBe('info');
    const long = checks(extract(`<title>${'a'.repeat(61)}</title>`));
    expect(long.find((x) => x.tag === '<title>')!.note).toBe('61 characters. Titles over about 60 characters are often cut off in Google results.');
  });
  it('truncates at words and spots bad input', () => {
    expect(truncate('The quick brown fox jumps over', 18)).toBe('The quick brown...');
    expect(truncate('short', 18)).toBe('short');
    expect(looksLikeBareUrl('https://example.com/page')).toBe(true);
    expect(looksLikeBareUrl('example.com')).toBe(true);
    expect(looksLikeBareUrl('<meta name="x">')).toBe(false);
    expect(hasAnyTag('just some words')).toBe(false);
    expect(hasAnyTag('<meta property="og:title" content="x">')).toBe(true);
    expect(canShowImage('data:image/png;base64,AAAA')).toBe(true);
    expect(canShowImage('https://example.com/a.png')).toBe(false);
    expect(canShowImage('data:text/html,<script>')).toBe(false);
  });
});
