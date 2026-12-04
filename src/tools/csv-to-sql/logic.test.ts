import { describe, it, expect } from 'vitest';
import { inferType, sqlName, toSql } from './logic';

describe('csv to sql', () => {
  it('guesses column types and keeps leading zeros as text', () => {
    expect(inferType(['1', '-20', ''])).toBe('INTEGER');
    expect(inferType(['1.5', '2'])).toBe('REAL');
    expect(inferType(['01234', '560001'])).toBe('TEXT');
    expect(inferType(['a', '1'])).toBe('TEXT');
    expect(inferType(['', ''])).toBe('TEXT');
  });
  it('makes safe names', () => {
    expect(sqlName('Order ID', 'x')).toBe('order_id');
    expect(sqlName('2024 total', 'x')).toBe('_2024_total');
    expect(sqlName('  ', 'column_3')).toBe('column_3');
  });
  it('writes CREATE and INSERT with escaped quotes and NULL for blanks', () => {
    const r = toSql([['Name', 'Age', 'Name'], ["O'Brien", '41', 'x'], ['Mina', '', '']], 'People List');
    expect(r.columns).toEqual([{ name: 'name', type: 'TEXT' }, { name: 'age', type: 'INTEGER' }, { name: 'name_2', type: 'TEXT' }]);
    expect(r.sql).toContain('CREATE TABLE people_list (\n  name TEXT,\n  age INTEGER,\n  name_2 TEXT\n);');
    expect(r.sql).toContain("  ('O''Brien', 41, 'x'),\n  ('Mina', NULL, NULL);");
    expect(r.count).toBe(2);
  });
  it('batches inserts and can skip CREATE', () => {
    const r = toSql([['n'], ['1'], ['2'], ['3']], 't', { create: false, batch: 2 });
    expect(r.sql.match(/INSERT INTO/g)?.length).toBe(2);
    expect(r.sql).not.toContain('CREATE');
  });
});
