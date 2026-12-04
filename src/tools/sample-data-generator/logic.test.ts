import { describe, it, expect } from 'vitest';
import { generate, rng } from './logic';

describe('sample data generator', () => {
  it('gives the same table for the same seed', () => {
    expect(generate(['id', 'name', 'email', 'amount'], 5, 42)).toEqual(generate(['id', 'name', 'email', 'amount'], 5, 42));
    expect(generate(['name'], 5, 1)).not.toEqual(generate(['name'], 5, 2));
    expect(rng(7)()).toBeGreaterThanOrEqual(0);
  });
  it('makes well formed values and only example.com emails', () => {
    const rows = generate(['id', 'first', 'last', 'email', 'city', 'country', 'date', 'amount', 'integer', 'boolean', 'uuid', 'status', 'company'], 50, 9);
    expect(rows.length).toBe(51);
    expect(rows[0]).toEqual(['id', 'first_name', 'last_name', 'email', 'city', 'country', 'date', 'amount', 'quantity', 'active', 'uuid', 'status', 'company']);
    for (const r of rows.slice(1)) {
      expect(r[3]).toMatch(/^[a-z]+\.[a-z]+\d{2}@example\.com$/);
      expect(r[3].startsWith(`${r[1]}.${r[2]}`.toLowerCase())).toBe(true);
      expect(r[6]).toMatch(/^202[45]-\d{2}-\d{2}$/);
      expect(r[7]).toMatch(/^\d+\.\d{2}$/);
      expect(r[10]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
    expect(rows[1][0]).toBe('1');
  });
  it('names repeated fields apart and caps the row count', () => {
    expect(generate(['amount', 'amount'], 1, 1)[0]).toEqual(['amount', 'amount_2']);
    expect(generate(['id'], 99999, 1).length).toBe(10001);
  });
});
