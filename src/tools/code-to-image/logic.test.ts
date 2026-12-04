import { describe, it, expect } from 'vitest';
import { tokenize, prepare } from './logic';

describe('code to image', () => {
  it('colours keywords, strings, numbers and comments', () => {
    const t = tokenize('const x = "hi" + 42; // note');
    expect(t.map((x) => x.kind)).toEqual(['keyword', 'plain', 'string', 'plain', 'number', 'plain', 'comment']);
    expect(t.map((x) => x.text).join('')).toBe('const x = "hi" + 42; // note');
  });
  it('does not treat a hash inside a string as a comment', () => {
    const t = tokenize('color = "#fff"');
    expect(t.some((x) => x.kind === 'comment')).toBe(false);
  });
  it('prepares lines', () => {
    expect(prepare('\ta\n\n\n')).toEqual(['  a']);
    expect(prepare('a\n'.repeat(200)).length).toBe(120);
  });
});
