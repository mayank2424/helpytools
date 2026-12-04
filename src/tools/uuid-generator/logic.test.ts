import { describe, it, expect } from 'vitest';
import { uuidV4, v7Generator, ulidGenerator, inspect, formatUuid } from './logic';

const fixed = (byte: number) => (n: number) => new Uint8Array(n).fill(byte);

describe('uuid generator', () => {
  it('v4 sets version and variant bits', () => {
    expect(uuidV4(fixed(0xff))).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
    expect(uuidV4(fixed(0x00))).toBe('00000000-0000-4000-8000-000000000000');
    const r = uuidV4();
    expect(r).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('v7 puts the ms timestamp first (RFC 9562 example time)', () => {
    // RFC 9562 appendix A.6 uses 2022-02-22 19:22:22 UTC = 0x017F22E279B0.
    const gen = v7Generator(fixed(0), () => 0x017f22e279b0);
    const a = gen();
    expect(a).toBe('017f22e2-79b0-7000-8000-000000000000');
    expect(gen()).toBe('017f22e2-79b0-7000-8000-000000000001');
    const i = inspect(a);
    expect(i).toMatchObject({ kind: 'UUID version 7', version: 7, variant: 'RFC 9562' });
    expect((i as { time: Date }).time.toISOString()).toBe('2022-02-22T19:22:22.000Z');
  });
  it('v7 stays sorted in bulk', () => {
    const gen = v7Generator(undefined, () => 1700000000000);
    const list = Array.from({ length: 50 }, () => gen());
    expect([...list].sort()).toEqual(list);
    expect(new Set(list).size).toBe(50);
    list.forEach((u) => expect(u).toMatch(/^018bcfe5-6800-7[0-9a-f]{3}-[89ab]/));
  });
  it('ULID time and randomness encoding', () => {
    const gen = ulidGenerator(fixed(0), () => 1469918176385);
    expect(gen()).toBe('01ARYZ6S410000000000000000');
    expect(gen()).toBe('01ARYZ6S410000000000000001');
    expect((inspect('01ARYZ6S41TSV4RRFFQ69G5FAV') as { time: Date }).time.getTime()).toBe(1469918176385);
    const g2 = ulidGenerator(undefined, () => 1469918176385);
    const l = Array.from({ length: 20 }, () => g2());
    expect([...l].sort()).toEqual(l);
    l.forEach((u) => expect(u).toMatch(/^01ARYZ6S41[0-9A-HJKMNP-TV-Z]{16}$/));
  });
  it('inspects v1, v4, nil and rejects junk', () => {
    expect(inspect('00000000-0000-0000-0000-000000000000')).toEqual({ kind: 'Nil UUID', note: 'All bits are zero.' });
    expect(inspect('{F81D4FAE-7DEC-11D0-A765-00A0C91E6BF6}')).toMatchObject({ kind: 'UUID version 1', version: 1 });
    expect((inspect('f81d4fae-7dec-11d0-a765-00a0c91e6bf6') as { time: Date }).time.toISOString()).toBe('1997-02-03T17:43:12.216Z');
    expect(inspect('9b2c1d5e-3f4a-4b6c-8d7e-0f1a2b3c4d5e')).toMatchObject({ version: 4, note: '122 random bits, no timestamp.' });
    expect(inspect('hello')).toEqual({ error: 'That is not a UUID or ULID. A UUID has 32 hex digits, usually as 8-4-4-4-12; a ULID has 26 characters.' });
    expect(formatUuid(new Uint8Array(16))).toBe('00000000-0000-0000-0000-000000000000');
  });
});
