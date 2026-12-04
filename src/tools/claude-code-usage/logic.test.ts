import { describe, it, expect } from 'vitest';
import { UsageAggregator, costOf, normaliseModel, compact, shortPath, totalTokens } from './logic';

const line = (o: Record<string, unknown>) => JSON.stringify(o);
const asst = (id: string, model: string, usage: Record<string, unknown>, extra: Record<string, unknown> = {}) => line({
  type: 'assistant', uuid: `u-${id}`, requestId: `req-${id}`, sessionId: 's1', cwd: '/Users/ana/Work/shop', timestamp: '2026-11-03T12:00:00.000Z',
  isSidechain: false, message: { id: `msg-${id}`, model, role: 'assistant', usage }, ...extra,
});

describe('claude code usage', () => {
  it('normalises model ids', () => {
    expect(normaliseModel('claude-haiku-4-5-20251001')).toBe('claude-haiku-4-5');
    expect(normaliseModel('claude-opus-5-5[1m]')).toBe('claude-opus-5-5');
  });

  it('prices one message from the published per-million rates', () => {
    expect(costOf('claude-opus-5-5', { input: 1e6, output: 1e6, write5m: 1e6, write1h: 1e6, read: 1e6 })).toBe(4 + 20 + 5 + 8 + 0.2);
    expect(costOf('claude-sonnet-4-6', { input: 2e6, output: 0, write5m: 0, write1h: 0, read: 0 })).toBe(6);
    expect(costOf('claude-haiku-5-5', { input: 50_000, output: 0, write5m: 0, write1h: 0, read: 60_000 })).toBeCloseTo((50_000 * 0.5 + 60_000 * 0.05) / 1e6, 10);
    expect(costOf('claude-sonnet-5', { input: 1e6, output: 0, write5m: 0, write1h: 0, read: 0 }, { geo: 'us' })).toBeCloseTo(2.2, 10);
    expect(costOf('claude-opus-5-5', { input: 1, output: 1, write5m: 0, write1h: 0, read: 0 }, { speed: 'fast' })).toBeNull();
    expect(costOf('claude-unknown-9', { input: 1, output: 1, write5m: 0, write1h: 0, read: 0 })).toBeNull();
  });

  it('aggregates by day, project, model and session, counting repeated responses once', () => {
    const a = new UsageAggregator();
    a.addText([
      line({ type: 'user', message: { role: 'user', content: 'hi' }, timestamp: '2026-11-03T11:59:00.000Z' }),
      asst('1', 'claude-opus-5-5', { input_tokens: 10, output_tokens: 100, cache_creation_input_tokens: 1000, cache_read_input_tokens: 5000, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 1000 } }),
      asst('1', 'claude-opus-5-5', { input_tokens: 10, output_tokens: 250, cache_creation_input_tokens: 1000, cache_read_input_tokens: 5000, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 1000 } }),
      asst('2', 'claude-sonnet-4-6', { input_tokens: 5, output_tokens: 50, cache_creation_input_tokens: 200, cache_read_input_tokens: 0 }, { sessionId: 's2', cwd: '/Users/ana/Work/api', timestamp: '2026-11-04T12:00:00.000Z', isSidechain: true }),
      asst('3', '<synthetic>', { input_tokens: 0, output_tokens: 0 }),
      '{"type":"assistant","usage": broken',
      line({ type: 'summary', summary: 'x', usage: 'not an object' }),
      '',
    ].join('\n'));
    const r = a.result();
    expect(r.messages).toBe(2);
    expect(r.duplicates).toBe(1);
    expect(r.badLines).toBe(1);
    expect(r.sessions).toBe(2);
    expect(r.subagentMessages).toBe(1);
    expect(r.totals).toMatchObject({ input: 15, output: 300, write5m: 200, write1h: 1000, read: 5000, messages: 2, unpriced: 0 });
    expect(totalTokens(r.totals)).toBe(6515);
    expect(r.byDay.map((d) => [d.key, totalTokens(d)])).toEqual([['2026-11-03', 6260], ['2026-11-04', 255]]);
    expect(r.byProject.map((p) => p.key)).toEqual(['~/Work/shop', '~/Work/api']);
    expect(r.byModel.map((m) => m.key)).toEqual(['claude-opus-5-5', 'claude-sonnet-4-6']);
    const opus = (10 * 4 + 250 * 20 + 1000 * 8 + 5000 * 0.2) / 1e6;
    const sonnet = (5 * 3 + 50 * 15 + 200 * 3.75) / 1e6;
    expect(r.totals.cost).toBeCloseTo(opus + sonnet, 12);
    expect(r.firstDay).toBe('2026-11-03');
    expect(r.lastDay).toBe('2026-11-04');
    expect(r.topSessions[0]).toMatchObject({ key: 's1', project: '~/Work/shop', messages: 1 });
  });

  it('lists models it cannot price and falls back to the folder name without cwd', () => {
    const a = new UsageAggregator();
    a.addLine(asst('9', 'claude-future-9', { input_tokens: 1, output_tokens: 2 }, { cwd: undefined }), '-Users-ana-Work-x');
    const r = a.result();
    expect(r.unpricedModels).toEqual(['claude-future-9']);
    expect(r.byProject[0].key).toBe('-Users-ana-Work-x');
    expect(r.totals.cost).toBe(0);
    expect(r.totals.unpriced).toBe(1);
  });

  it('formats compact numbers and short paths', () => {
    expect([compact(999), compact(12_345), compact(4_560_000), compact(1_234_000_000)]).toEqual(['999', '12.3K', '4.56M', '1.23B']);
    expect(shortPath('/Users/ana/Work/app')).toBe('~/Work/app');
  });
});
