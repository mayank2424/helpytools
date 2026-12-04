import { describe, it, expect } from 'vitest';
import { deviceOptions, mediaConstraints, cameraError } from './logic';

describe('webcam helpers', () => {
  it('names devices', () => {
    const d = [
      { deviceId: 'a', kind: 'videoinput', label: '' },
      { deviceId: 'b', kind: 'audioinput', label: 'Built-in mic' },
      { deviceId: 'c', kind: 'videoinput', label: 'FaceTime HD' },
      { deviceId: '', kind: 'videoinput', label: '' },
    ];
    expect(deviceOptions(d, 'videoinput')).toEqual([{ value: 'a', label: 'Camera 1' }, { value: 'c', label: 'FaceTime HD' }]);
    expect(deviceOptions(d, 'audioinput')).toEqual([{ value: 'b', label: 'Built-in mic' }]);
  });
  it('builds constraints', () => {
    expect(mediaConstraints('', '', '720')).toEqual({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
    expect(mediaConstraints('cam', null, '1080')).toEqual({ video: { width: { ideal: 1920 }, height: { ideal: 1080 }, deviceId: { exact: 'cam' } }, audio: false });
    expect(mediaConstraints('', 'mic', '720').audio).toEqual({ deviceId: { exact: 'mic' } });
  });
  it('explains errors', () => {
    expect(cameraError('NotAllowedError')).toMatch(/blocked/);
    expect(cameraError('NotFoundError')).toMatch(/No camera/);
    expect(cameraError('Weird')).toBe('The camera could not be started.');
  });
});
