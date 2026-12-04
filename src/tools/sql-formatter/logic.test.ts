import { describe, it, expect } from 'vitest';
import { formatSql, friendlySqlError } from './logic';

describe('sql formatter', () => {
  it('formats with upper keywords and 2 spaces', async () => {
    expect(await formatSql('select a, b from t where x=1', { dialect: 'postgresql', keywordCase: 'upper', indent: '2' }))
      .toBe('SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 1');
  });
  it('lower case and tabs', async () => {
    expect(await formatSql('SELECT a FROM t', { dialect: 'sql', keywordCase: 'lower', indent: 'tab' })).toBe('select\n\ta\nfrom\n\tt');
  });
  it('keeps keyword case when asked', async () => {
    expect(await formatSql('Select a From t', { dialect: 'sql', keywordCase: 'preserve', indent: '4' })).toBe('Select\n    a\nFrom\n    t');
  });
  it('explains errors', async () => {
    let msg = '';
    try { await formatSql("select 'abc from t", { dialect: 'sql', keywordCase: 'upper', indent: '2' }); } catch (e) { msg = friendlySqlError((e as Error).message); }
    expect(msg).toBe("Could not read this SQL at line 1, column 8, near 'abc from. Check that every quote is closed.");
    try { await formatSql('select (a from', { dialect: 'sql', keywordCase: 'upper', indent: '2' }); } catch (e) { msg = friendlySqlError((e as Error).message); }
    expect(msg).toBe('This SQL ends too early at line 1, column 15: a bracket or statement is not finished.');
  });
});
