import { describe, it, expect } from 'vitest';
import { buildUtm } from './logic';

describe('utm builder', () => {
  it('adds tags, lower cased with dashes, and keeps existing query and hash', () => {
    const r = buildUtm('example.com/pricing?plan=pro#faq', { source: 'Newsletter', medium: 'Email', campaign: 'Spring Sale' });
    expect(r).toEqual({ ok: true, url: 'https://example.com/pricing?plan=pro&utm_source=newsletter&utm_medium=email&utm_campaign=spring-sale#faq' });
  });
  it('replaces old tags, skips blank ones, and can keep case', () => {
    const r = buildUtm('https://a.io/?utm_source=old&utm_term=x', { source: 'X', medium: '', campaign: 'Launch Day', term: '' }, false);
    expect(r).toEqual({ ok: true, url: 'https://a.io/?utm_source=X&utm_campaign=Launch+Day' });
  });
  it('explains bad input', () => {
    expect(buildUtm('', { source: 'x', medium: '', campaign: '' })).toMatchObject({ ok: false });
    expect(buildUtm('not a url', { source: 'x', medium: '', campaign: '' })).toMatchObject({ ok: false });
    expect(buildUtm('example.com', { source: ' ', medium: '', campaign: '' })).toMatchObject({ ok: false, error: 'Add a source, such as newsletter or x.' });
  });
});
