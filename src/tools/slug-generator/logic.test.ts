import { describe, it, expect } from 'vitest';
import { slugify, transliterate } from './logic';

describe('slugs', () => {
  it('makes clean slugs', () => {
    expect(slugify('10 Tips for Better Sleep & More Energy')).toBe('10-tips-for-better-sleep-and-more-energy');
    expect(slugify("Café Crème: A Barista's Guide")).toBe('cafe-creme-a-baristas-guide');
    expect(slugify('Über die Straße')).toBe('uber-die-strasse');
    expect(slugify('Как приготовить борщ')).toBe('kak-prigotovit-borshch');
    expect(slugify('Ελληνικά')).toBe('ellinika');
  });
  it('options', () => {
    expect(slugify('The Quick Guide to URLs', { separator: '_', removeStopWords: true })).toBe('quick_guide_urls');
    expect(slugify('The Quick Guide to Writing', { maxLength: 15 })).toBe('the-quick-guide');
    expect(slugify('Keep Case', { lowercase: false })).toBe('Keep-Case');
    expect(slugify('Привет мир', { transliterate: false })).toBe('привет-мир');
  });
  it('transliterates special letters', () => {
    expect(transliterate('Æsir Øre Łódź')).toBe('AEsir Ore Lodz');
  });
});
