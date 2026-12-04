import { describe, it, expect } from 'vitest';
import { countWords, countChars, countCharsNoSpaces, countSentences, countParagraphs, duration, topKeywords, stats } from './logic';

describe('word counter', () => {
  it('counts words with apostrophes, hyphens and numbers', () => {
    expect(countWords("Don't stop: well-known 12.5 percent rise!")).toBe(6);
    expect(countWords('')).toBe(0);
    expect(countWords('日本語のテキスト')).toBe(8);
  });
  it('counts characters as people see them', () => {
    expect(countChars('café')).toBe(4);
    expect(countChars('cafe\u0301')).toBe(4);
    expect(countChars('hi 👍🏽')).toBe(4);
    expect(countCharsNoSpaces('a b\tc\n')).toBe(3);
  });
  it('counts sentences and skips common abbreviations', () => {
    expect(countSentences('Mr. Smith went to Washington. He stayed for 2.5 days! Did he enjoy it?')).toBe(3);
    expect(countSentences('e.g. this is one sentence.')).toBe(1);
    expect(countSentences('No full stop at the end')).toBe(1);
  });
  it('counts paragraphs separated by blank lines', () => {
    expect(countParagraphs('One.\n\nTwo.\n  \nThree.\n\n\n')).toBe(3);
  });
  it('formats durations', () => {
    expect(duration(238, 238)).toBe('1 min');
    expect(duration(119, 238)).toBe('30 s');
    expect(duration(357, 238)).toBe('1 min 30 s');
    expect(duration(0, 238)).toBe('0 s');
  });
  it('lists top keywords without stop words', () => {
    expect(topKeywords('The cat and the cat and a dog.', 3)).toEqual([{ word: 'cat', count: 2, percent: 25 }, { word: 'dog', count: 1, percent: 12.5 }]);
  });
  it('gives a full summary', () => {
    const s = stats('Hello world. Hello again.\n\nNew para.');
    expect(s).toMatchObject({ words: 6, sentences: 3, paragraphs: 2, lines: 3, uniqueWords: 5 });
  });
});
