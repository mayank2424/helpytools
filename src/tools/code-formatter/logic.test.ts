import { describe, it, expect } from 'vitest';
import { formatCode, explainError, langForExt, type FormatOptions } from './logic';

const O: FormatOptions = { printWidth: 80, indent: '2', semi: true, singleQuote: false };

describe('code formatter', () => {
  it('formats JavaScript with options', async () => {
    expect(await formatCode('const a={b:1,c:[1,2]};function f(x){return x*2}', 'javascript', O)).toBe('const a = { b: 1, c: [1, 2] };\nfunction f(x) {\n  return x * 2;\n}\n');
    expect(await formatCode("let s = \"hi\"", 'javascript', { ...O, semi: false, singleQuote: true })).toBe("let s = 'hi'\n");
  });
  it('formats TypeScript, CSS, JSON, Markdown and HTML', async () => {
    expect(await formatCode('interface A{a:string;b?:number}', 'typescript', O)).toBe('interface A {\n  a: string;\n  b?: number;\n}\n');
    expect(await formatCode('a{color:red;margin:0 auto}', 'css', { ...O, indent: '4' })).toBe('a {\n    color: red;\n    margin: 0 auto;\n}\n');
    expect(await formatCode('{"a":1,"b":[true,null]}', 'json', O)).toBe('{ "a": 1, "b": [true, null] }\n');
    expect(await formatCode('#  Title\n*  one\n*  two', 'markdown', O)).toBe('# Title\n\n- one\n- two\n');
    expect(await formatCode('<ul><li>a</li><li>b</li></ul>', 'html', O)).toBe('<ul>\n  <li>a</li>\n  <li>b</li>\n</ul>\n');
  });
  it('explains syntax errors with line and column', async () => {
    let msg = '';
    try { await formatCode('const a = {\n  b: 1,\n  c: ;\n}', 'javascript', O); } catch (e) { msg = explainError(e).message; }
    expect(msg).toBe('Line 3, column 6: Unexpected token.');
  });
  it('maps extensions', () => {
    expect(langForExt('TSX')).toBe('typescript');
    expect(langForExt('foo')).toBeUndefined();
  });
});
