import { describe, it, expect } from 'vitest';
import { haystack, matches } from '../../src/kit/cat-search';

describe('category search', () => {
  const hay = haystack({ name: 'Compress PDF', summary: 'Make a PDF smaller for email.', keywords: ['shrink', 'reduce size'], formats: ['pdf'] });

  it('matches every word in any order, ignoring case', () => {
    expect(matches(hay, 'pdf compress')).toBe(true);
    expect(matches(hay, 'SHRINK')).toBe(true);
    expect(matches(hay, 'reduce email')).toBe(true);
  });

  it('needs every word to match', () => {
    expect(matches(hay, 'compress video')).toBe(false);
  });

  it('an empty or blank query matches everything', () => {
    expect(matches(hay, '')).toBe(true);
    expect(matches(hay, '   ')).toBe(true);
  });

  it('ignores accents and punctuation in the query', () => {
    expect(matches(haystack({ name: 'Résumé builder', summary: '', keywords: [] }), 'resume')).toBe(true);
    expect(matches(hay, 'compress, pdf!')).toBe(true);
  });
});
