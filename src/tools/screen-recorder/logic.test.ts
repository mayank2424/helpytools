import { describe, it, expect } from 'vitest';
import { pickVideoMime, extForType, captureSupport, recordingName, clock, elapsedMs, audioPlan } from './logic';

describe('recorder helpers', () => {
  it('prefers MP4, then WebM', () => {
    expect(pickVideoMime((t) => t.startsWith('video/mp4'))?.ext).toBe('mp4');
    expect(pickVideoMime((t) => t === 'video/webm;codecs=vp8,opus')).toEqual({ mime: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM (VP8, Opus)' });
    expect(pickVideoMime(() => false)).toBeNull();
    expect(pickVideoMime(() => { throw new Error('x'); })).toBeNull();
    expect(extForType('video/x-matroska;codecs=avc1')).toBe('webm');
    expect(extForType('video/mp4;codecs=avc1')).toBe('mp4');
  });
  it('checks support in order', () => {
    expect(captureSupport({ secure: false, api: true, recorder: true })).toBe('insecure');
    expect(captureSupport({ secure: true, api: false, recorder: true })).toBe('no-api');
    expect(captureSupport({ secure: true, api: true, recorder: false })).toBe('no-recorder');
    expect(captureSupport({ secure: true, api: true, recorder: true })).toBe('ok');
  });
  it('names and times recordings', () => {
    expect(recordingName('screen-recording', new Date(2026, 11, 4, 9, 5, 7), 'webm')).toBe('screen-recording-2026-12-04-09-05-07.webm');
    expect(recordingName('webcam', new Date(2026, 0, 1, 0, 0, 0))).toBe('webcam-2026-01-01-00-00-00');
    expect(clock(0)).toBe('0:00');
    expect(clock(65_400)).toBe('1:05');
    expect(clock(3_725_000)).toBe('1:02:05');
    expect(elapsedMs(1000, 5000, 7500)).toBe(3500);
    expect(elapsedMs(1000, null, 7500)).toBe(1000);
  });
  it('plans audio', () => {
    expect(audioPlan(true, true)).toBe('mix');
    expect(audioPlan(false, true)).toBe('system');
    expect(audioPlan(true, false)).toBe('mic');
    expect(audioPlan(false, false)).toBe('none');
  });
});
