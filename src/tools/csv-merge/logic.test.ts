import { describe, it, expect } from 'vitest';
import { mergeTables } from './logic';

describe('csv merge', () => {
  it('matches columns by header name and fills the gaps', () => {
    const r = mergeTables([[['Name', 'City'], ['Asha', 'Pune']], [['city', 'name', 'Age'], ['Delhi', 'Leo', '30']]]);
    expect(r.rows).toEqual([['Name', 'City', 'Age'], ['Asha', 'Pune', ''], ['Leo', 'Delhi', '30']]);
    expect(r).toMatchObject({ columns: 3, added: 2 });
  });
  it('can add the file each row came from, and skips empty files', () => {
    const r = mergeTables([[['a'], ['1']], [], [['a'], ['2']]], { source: ['one.csv', 'none.csv', 'two.csv'] });
    expect(r.rows).toEqual([['a', 'source'], ['1', 'one.csv'], ['2', 'two.csv']]);
  });
});
