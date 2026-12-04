/** Webcam recorder helpers: device names and constraints. Pure, unit tested. */

export interface DeviceLike { deviceId: string; kind: string; label: string; groupId?: string }

/** Choices for a device select. Browsers hide labels until access is allowed, so unnamed devices get numbers. */
export function deviceOptions(devices: DeviceLike[], kind: 'videoinput' | 'audioinput'): { value: string; label: string }[] {
  const noun = kind === 'videoinput' ? 'Camera' : 'Microphone';
  return devices.filter((d) => d.kind === kind && d.deviceId).map((d, i) => ({ value: d.deviceId, label: d.label || `${noun} ${i + 1}` }));
}

/** getUserMedia constraints for the chosen devices. An empty id means the browser's default. */
export function mediaConstraints(cameraId: string, micId: string | null, quality: '720' | '1080'): MediaStreamConstraints {
  const h = quality === '1080' ? 1080 : 720;
  const video: MediaTrackConstraints = { width: { ideal: Math.round((h * 16) / 9) }, height: { ideal: h } };
  if (cameraId) video.deviceId = { exact: cameraId };
  const audio: boolean | MediaTrackConstraints = micId === null ? false : micId ? { deviceId: { exact: micId } } : true;
  return { video, audio };
}

/** A plain sentence for a getUserMedia failure. */
export function cameraError(name: string): string {
  if (name === 'NotAllowedError' || name === 'SecurityError') return "Camera access was blocked. Allow the camera (and microphone) for this site in your browser's site settings, usually the icon next to the address bar, then press Start camera again.";
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found, or the chosen one is not available. Plug one in or pick another, then press Start camera again.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'The camera is busy or unavailable. Close other apps or tabs using it, then press Start camera again.';
  return 'The camera could not be started.';
}
