/** Speed and pitch planning for change-audio-speed. */

/** Output length in seconds after a speed change. */
export const newDuration = (seconds: number, speed: number) => seconds / speed;

/** Total pitch change in semitones: tape-style speed changes pitch by 12 * log2(speed). */
export function pitchChange(speed: number, preservePitch: boolean, semitones: number): number {
  return (preservePitch ? 0 : 12 * Math.log2(speed)) + semitones;
}

/** Limits: time stretching sounds acceptable from half to double speed. */
export function speedLimits(preservePitch: boolean): { min: number; max: number } {
  return preservePitch ? { min: 0.5, max: 2 } : { min: 0.25, max: 4 };
}

export const clampSpeed = (s: number, preservePitch: boolean) => {
  const { min, max } = speedLimits(preservePitch);
  return Math.min(max, Math.max(min, s));
};
