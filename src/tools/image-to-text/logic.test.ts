import { describe, it, expect } from 'vitest';
import { cleanOcrText, countWords, confidenceLabel, averageConfidence, combine } from './logic';

describe('image-to-text logic', () => {
  it('cleans OCR text', () => {
    expect(cleanOcrText('\n\nHello  \r\nworld \n\n\n\nBye\n\n')).toBe('Hello\nworld\n\nBye');
  });
  it('counts words', () => {
    expect(countWords(' Invoice number\n48213 ')).toBe(3);
    expect(countWords('')).toBe(0);
  });
  it('labels confidence', () => {
    expect(confidenceLabel(91.6)).toBe('92% high');
    expect(confidenceLabel(70)).toBe('70% fair');
    expect(confidenceLabel(12.2)).toBe('12% low');
    expect(confidenceLabel(140)).toBe('100% high');
  });
  it('averages confidence by words', () => {
    expect(averageConfidence([{ confidence: 90, words: 30 }, { confidence: 60, words: 10 }, { confidence: 0, words: 0 }])).toBe(83);
    expect(averageConfidence([])).toBe(0);
  });
  it('combines texts', () => {
    expect(combine([{ name: 'a.png', text: 'Hi' }])).toBe('Hi\n');
    expect(combine([{ name: 'a.png', text: 'Hi' }, { name: 'b.png', text: '' }])).toBe('a.png\n-----\nHi\n\nb.png\n-----\n(no text found)\n');
  });
});
