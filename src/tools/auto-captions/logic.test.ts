import { describe, it, expect } from 'vitest';
import { showTime, parseTime, cueProblem, tidyCues } from './logic';

describe('auto-captions logic', () => {
  it('shows and reads times', () => {
    expect(showTime(62.5)).toBe('00:01:02.500');
    expect(parseTime('00:01:02.500')).toBe(62.5);
    expect(parseTime('1:02.5')).toBe(62.5);
    expect(parseTime('62,25')).toBe(62.25);
    expect(parseTime('1:00:00')).toBe(3600);
    expect(parseTime('abc')).toBeNull();
    expect(parseTime('1::2')).toBeNull();
    expect(parseTime('')).toBeNull();
  });
  it('finds problems', () => {
    expect(cueProblem([{ start: 0, end: 1, text: 'Hi' }])).toBeNull();
    expect(cueProblem([{ start: 0, end: 1, text: 'Hi' }, { start: 2, end: 2, text: 'x' }])).toBe('Caption 2 ends before it starts. Check its times.');
    expect(cueProblem([{ start: 0, end: 1, text: '  ' }])).toBe('Caption 1 has no text. Type the words or remove it.');
    expect(cueProblem([{ start: 9, end: 10, text: 'late' }], 5)).toBe('Caption 1 starts after the video ends (5.0 s).');
  });
  it('tidies cues', () => {
    expect(tidyCues([{ start: 3, end: 4, text: ' b ' }, { start: 1, end: 2, text: 'a' }])).toEqual([{ start: 1, end: 2, text: 'a' }, { start: 3, end: 4, text: 'b' }]);
  });
});
