import { describe, it, expect } from 'vitest';
import { acceptWindow, cleanText, isSilent, toText, clock, wordCount, splitSegment, segmentsToCues, toSrt, toVtt } from './logic';

describe('transcribe-audio logic', () => {
  it('cleans chunk text and drops silence markers', () => {
    expect(cleanText('  Hello   there ')).toBe('Hello there');
    expect(cleanText(' [BLANK_AUDIO]')).toBe('');
    expect(cleanText('(silence)')).toBe('');
    expect(cleanText('[Music]')).toBe('[Music]');
  });

  it('offsets complete windows and moves on by the full window', () => {
    const r = acceptWindow(30, 30, [{ text: ' One.', timestamp: [0, 4.2] }, { text: ' Two.', timestamp: [5, 9.5] }], false);
    expect(r.segments).toEqual([{ start: 30, end: 34.2, text: 'One.' }, { start: 35, end: 39.5, text: 'Two.' }]);
    expect(r.next).toBe(60);
  });

  it('drops a cut-off last segment and resumes where it started', () => {
    const r = acceptWindow(0, 30, [{ text: 'Done.', timestamp: [0, 20] }, { text: 'Half a', timestamp: [24.5, null] }], false);
    expect(r.segments).toEqual([{ start: 0, end: 20, text: 'Done.' }]);
    expect(r.next).toBe(24.5);
  });

  it('keeps a cut-off segment in the last window, ending at the window end', () => {
    const r = acceptWindow(60, 12, [{ text: 'End', timestamp: [2, null] }], true);
    expect(r.segments).toEqual([{ start: 62, end: 72, text: 'End' }]);
    expect(r.next).toBe(72);
  });

  it('detects silence', () => {
    expect(isSilent(new Float32Array(100))).toBe(true);
    const a = new Float32Array(100); a[50] = 0.2;
    expect(isSilent(a)).toBe(false);
    expect(isSilent(a, 0, 40)).toBe(true);
  });

  it('writes text', () => {
    const s = [{ start: 0, end: 2, text: 'Hello world.' }, { start: 3723.4, end: 3725, text: 'Bye.' }];
    expect(toText(s)).toBe('Hello world.\nBye.\n');
    expect(toText(s, true)).toBe('[00:00:00] Hello world.\n[01:02:03] Bye.\n');
    expect(toText([])).toBe('');
    expect(clock(61.9)).toBe('00:01:01');
    expect(wordCount(s)).toBe(3);
  });

  it('splits long segments by characters', () => {
    const parts = splitSegment({ start: 0, end: 10, text: 'aaaa bbbb cccc dddd' }, 9);
    expect(parts).toEqual([{ start: 0, end: 5, text: 'aaaa bbbb' }, { start: 5, end: 10, text: 'cccc dddd' }]);
  });

  it('makes cues that never overlap, as SRT and VTT', () => {
    const cues = segmentsToCues([{ start: 0, end: 2.5, text: 'One' }, { start: 2, end: 4, text: 'Two' }]);
    expect(cues).toEqual([{ start: 0, end: 2, text: 'One' }, { start: 2, end: 4, text: 'Two' }]);
    expect(toSrt(cues)).toBe('1\n00:00:00,000 --> 00:00:02,000\nOne\n\n2\n00:00:02,000 --> 00:00:04,000\nTwo\n');
    expect(toVtt(cues)).toBe('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nOne\n\n00:00:02.000 --> 00:00:04.000\nTwo\n');
  });
});
