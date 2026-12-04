import { describe, it, expect } from 'vitest';
import { parseSubtitles, toSrt, toVtt, stamp, cueAt, wrapText, fontPx, chunksToCues, stripTags } from './logic';

const SRT = `1
00:00:01,000 --> 00:00:03,500
<i>Hello</i> there

2
00:00:04,250 --> 00:00:06,000
Second line
two
`;

describe('subtitles', () => {
  it('parses SRT with markup removed and line breaks kept', () => {
    const c = parseSubtitles(SRT);
    expect(c).toEqual([{ start: 1, end: 3.5, text: 'Hello there' }, { start: 4.25, end: 6, text: 'Second line\ntwo' }]);
  });
  it('parses WebVTT with short timestamps and CRLF', () => {
    const c = parseSubtitles('WEBVTT\r\n\r\n00:01.500 --> 00:02.000 align:start\r\n<v Sam>Hi\r\n');
    expect(c).toEqual([{ start: 1.5, end: 2, text: 'Hi' }]);
  });
  it('throws a plain error when there are no cues', () => {
    expect(() => parseSubtitles('just text')).toThrow(/No subtitles found/);
  });
  it('writes SRT and VTT stamps', () => {
    expect(stamp(3723.5, ',')).toBe('01:02:03,500');
    const c = parseSubtitles(SRT);
    expect(toSrt(c)).toContain('00:00:04,250 --> 00:00:06,000');
    expect(toVtt(c).startsWith('WEBVTT\n\n00:00:01.000 --> 00:00:03.500')).toBe(true);
  });
  it('finds the cue at a time', () => {
    const c = parseSubtitles(SRT);
    expect(cueAt(c, 2)?.text).toBe('Hello there');
    expect(cueAt(c, 3.8)).toBeNull();
    expect(cueAt(c, 5.9)?.text).toBe('Second line\ntwo');
  });
  it('wraps by width and keeps manual breaks', () => {
    expect(wrapText('aa bb cc\ndd', 5, (s) => s.length)).toEqual(['aa bb', 'cc', 'dd']);
  });
  it('sizes fonts with a floor', () => {
    expect(fontPx(1080, 0.06)).toBe(65);
    expect(fontPx(100, 0.06)).toBe(12);
  });
  it('groups recognised chunks into cues', () => {
    const c = chunksToCues([{ text: 'one', start: 0, end: 1 }, { text: 'two', start: 1.1, end: 2 }, { text: 'three', start: 5, end: 6 }]);
    expect(c).toEqual([{ start: 0, end: 2, text: 'one two' }, { start: 5, end: 6, text: 'three' }]);
  });
  it('strips entities and style overrides', () => {
    expect(stripTags('{\\an8}A &amp; B')).toBe('A & B');
  });
});
