import { describe, it, expect } from 'vitest';
import {
  DISKDEBT_PUBLISHED, SAMPLE_JSON, parseDiskdebtJson, parseShareQuery, isShareQuery, shareQuery, viewFromSummary, debtStatement, topRows, gb,
} from './logic';

const doc = (summary: unknown, extra: Record<string, unknown> = {}) => JSON.stringify({ version: 1, summary, ...extra });
const good = {
  headlineBytes: 3_000_000_000, safeBytes: 1_000_000_000, reviewBytes: 2_000_000_000, diskTotalBytes: 500_000_000_000,
  ecosystems: [
    { id: 'javascript', name: 'JavaScript', safeBytes: 500_000_000, reviewBytes: 2_000_000_000 },
    { id: 'xcode', safeBytes: 500_000_000, reviewBytes: 0 },
  ],
};

describe('diskdebt JSON', () => {
  it('is not published yet', () => expect(DISKDEBT_PUBLISHED).toBe(false));

  it('reads a valid summary and ignores the report entirely', () => {
    const r = parseDiskdebtJson(doc(good, { report: { items: [{ path: '/Users/secret/project/node_modules' }] } }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toEqual({ headlineBytes: 3e9, safeBytes: 1e9, reviewBytes: 2e9, diskTotalBytes: 5e11, ecosystems: [
      { id: 'javascript', safeBytes: 5e8, reviewBytes: 2e9 }, { id: 'xcode', safeBytes: 5e8, reviewBytes: 0 }] });
    expect(JSON.stringify(r.value)).not.toContain('secret');
  });

  it('prints the sample statement with the top five and everything else', () => {
    const r = parseDiskdebtJson(SAMPLE_JSON);
    if (!r.ok) throw new Error(r.error);
    const st = debtStatement(viewFromSummary(r.value), { sample: true });
    expect(st.title).toBe('Disk debt statement');
    expect(st.lines).toEqual([
      { label: 'JavaScript', value: '15.6 GB' }, { label: 'Xcode', value: '9.1 GB' }, { label: 'Local AI models', value: '6.2 GB' },
      { label: 'Python', value: '3.2 GB' }, { label: 'Homebrew', value: '2.8 GB' }, { label: 'Everything else', value: '6.1 GB' },
      { label: 'Safe to clear', value: '21.7 GB' }, { label: 'Worth a look', value: '21.4 GB' },
    ]);
    expect(st.total).toEqual({ label: 'TOTAL OUTSTANDING', value: '43.0 GB' });
    expect(st.note).toBe('Sample numbers, not a real Mac. 4% of the disk. Measured by diskdebt. Nothing was deleted.');
  });

  it('formats GB with one decimal and thousands separators', () => {
    expect(gb(0)).toBe('0.0 GB');
    expect(gb(1_234_567_890_123)).toBe('1,234.6 GB');
  });

  const bad: [string, string, RegExp][] = [
    ['empty', '   ', /Paste the output/],
    ['not json', 'Scanning Docker... 18.2 GB so far', /not diskdebt JSON/],
    ['broken json', '{"version":1,', /incomplete or broken/],
    ['array', '[1,2]', /Paste the output|not diskdebt JSON/],
    ['no version', JSON.stringify({ summary: good }), /no "version"/],
    ['wrong version', JSON.stringify({ version: 2, summary: good }), /version 1.*says version 2/],
    ['no summary', JSON.stringify({ version: 1 }), /no "summary"/],
    ['missing key', doc({ ...good, safeBytes: undefined }), /missing "safeBytes"/],
    ['string number', doc({ ...good, headlineBytes: '3000' }), /"headlineBytes" must be a whole number/],
    ['negative', doc({ ...good, reviewBytes: -1 }), /"reviewBytes" must be a whole number/],
    ['fraction', doc({ ...good, safeBytes: 1.5 }), /"safeBytes" must be a whole number/],
    ['zero disk', doc({ ...good, diskTotalBytes: 0 }), /more than zero/],
    ['bigger than disk', doc({ ...good, diskTotalBytes: 1_000 }), /more than the whole disk/],
    ['headline too big', doc({ ...good, headlineBytes: 4_000_000_000 }), /headline is bigger/],
    ['no ecosystems', doc({ ...good, ecosystems: {} }), /no "ecosystems" list/],
    ['unknown id', doc({ ...good, ecosystems: [{ id: 'cobol', safeBytes: 1, reviewBytes: 1 }] }), /unknown id "cobol"/],
    ['duplicate id', doc({ ...good, ecosystems: [good.ecosystems[0], good.ecosystems[0]] }), /appears twice/],
    ['bad name', doc({ ...good, ecosystems: [{ ...good.ecosystems[0], name: 5 }, good.ecosystems[1]] }), /name that is not text/],
    ['bad eco bytes', doc({ ...good, ecosystems: [{ id: 'go', safeBytes: 'x', reviewBytes: 0 }] }), /\(go\) needs safeBytes/],
    ['sums differ', doc({ ...good, ecosystems: [good.ecosystems[0]] }), /add up to 0.5 GB safe to clear, but the summary says 1.0 GB/],
  ];
  for (const [name, input, msg] of bad) {
    it(`rejects ${name}`, () => {
      const r = parseDiskdebtJson(input);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toMatch(msg);
    });
  }
});

describe('diskdebt share links', () => {
  it('builds a share query with totals only, biggest first', () => {
    const r = parseDiskdebtJson(doc(good));
    if (!r.ok) throw new Error(r.error);
    expect(shareQuery(r.value)).toBe('t=30&s=10&e=js25.xc5&v=1');
  });

  it('reads a valid share query', () => {
    const r = parseShareQuery('?t=430&s=217&e=js156.xc91.ai62.py32.hb28.rs27.dk24.go10&v=1');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.totalBytes).toBe(43e9);
    expect(r.value.safeBytes).toBe(21.7e9);
    expect(r.value.rows).toHaveLength(8);
    const st = debtStatement(r.value, { shared: true });
    expect(st.lines.map((l) => `${l.label} ${l.value}`)).toEqual([
      'JavaScript 15.6 GB', 'Xcode 9.1 GB', 'Local AI models 6.2 GB', 'Python 3.2 GB', 'Homebrew 2.8 GB', 'Everything else 6.1 GB',
      'Safe to clear 21.7 GB', 'Worth a look 21.3 GB']);
    expect(st.note).toMatch(/^Shared as a link: totals only\./);
  });

  it('round-trips the sample', () => {
    const s = parseDiskdebtJson(SAMPLE_JSON);
    if (!s.ok) throw new Error(s.error);
    const q = parseShareQuery(`?${shareQuery(s.value)}`);
    expect(q.ok).toBe(true);
    if (q.ok) expect(topRows(q.value).map((r) => r.label)).toEqual(topRows(viewFromSummary(s.value)).map((r) => r.label));
  });

  it('accepts an empty ecosystem list and zero debt', () => {
    const r = parseShareQuery('?t=0&s=0&e=&v=1');
    expect(r.ok).toBe(true);
    if (r.ok) expect(debtStatement(r.value).total?.value).toBe('0.0 GB');
  });

  it('knows when a query is meant to be a share link', () => {
    expect(isShareQuery('')).toBe(false);
    expect(isShareQuery('?ref=x')).toBe(false);
    expect(isShareQuery('?t=1')).toBe(true);
  });

  const bad: [string, string, RegExp][] = [
    ['missing v', '?t=10&s=5&e=js10', /missing "v"/],
    ['missing e', '?t=10&s=5&v=1', /missing "e"/],
    ['wrong version', '?t=10&s=5&e=js10&v=2', /newer version/],
    ['unknown key', '?t=10&s=5&e=js10&v=1&path=/Users/x', /unknown part "path"/],
    ['repeated key', '?t=10&t=11&s=5&e=js10&v=1', /"t" appears more than once/],
    ['decimal total', '?t=1.5&s=0&e=&v=1', /total is not a whole number/],
    ['negative safe', '?t=10&s=-1&e=js10&v=1', /safe amount is not a whole number/],
    ['leading zero', '?t=010&s=0&e=&v=1', /total is not a whole number/],
    ['over cap', '?t=1000000&s=0&e=&v=1', /total is not a whole number/],
    ['safe over total', '?t=10&s=11&e=js10&v=1', /safe amount is bigger than the total/],
    ['bad token', '?t=10&s=5&e=javascript10&v=1', /not an ecosystem code/],
    ['unknown code', '?t=10&s=5&e=zz10&v=1', /"zz" is not a known/],
    ['duplicate code', '?t=20&s=5&e=js10.js10&v=1', /"js" appears twice/],
    ['eco over total', '?t=10&s=5&e=js50.xc50&v=1', /add up to more than the total/],
    ['safe over ecosystems', '?t=100&s=90&e=js10&v=1', /bigger than all ecosystems/],
    ['script', '?t=10&s=5&e=<script>&v=1', /not an ecosystem code/],
  ];
  for (const [name, q, msg] of bad) {
    it(`rejects ${name}`, () => {
      const r = parseShareQuery(q);
      expect(r.ok).toBe(false);
      if (!r.ok) { expect(r.error).toMatch(msg); expect(r.error).toMatch(/^This share link is not valid: /); }
    });
  }
});
