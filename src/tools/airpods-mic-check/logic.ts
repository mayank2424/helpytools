/** Microphone check maths and device naming. Pure, unit tested. */

/** Level of a block of samples in dBFS (0 is full scale). Silence returns -Infinity. */
export function rmsDb(samples: Float32Array): number {
  if (!samples.length) return -Infinity;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
}

/** dBFS to a 0..1 meter position over a 60 dB range. */
export const meterPos = (db: number) => (Number.isFinite(db) ? Math.max(0, Math.min(1, (db + 60) / 60)) : 0);

/** Chrome names the system default "Default - <name>"; return the real name. */
export const realName = (label: string) => label.replace(/^(Default|Communications) - /, '').trim();

/** Does this input look like a Bluetooth headset (AirPods, Beats or a generic hands-free device)? */
export const isBluetoothHeadset = (label: string) => /airpods|beats|bluetooth|hands-?free|headset|buds/i.test(realName(label));

export type Verdict = 'silent' | 'quiet' | 'good' | 'loud';

/** Judge a recording from its peak and average levels in dBFS. */
export function verdict(peakDb: number, avgDb: number): Verdict {
  if (!Number.isFinite(peakDb) || peakDb < -55) return 'silent';
  if (avgDb < -42) return 'quiet';
  if (peakDb > -1) return 'loud';
  return 'good';
}

export const VERDICT_TEXT: Record<Verdict, string> = {
  silent: 'No sound reached the browser. The microphone may be muted, blocked in System Settings, or a different input is selected.',
  quiet: 'The microphone works but sounds quiet. Speak closer, or raise Input volume in System Settings, Sound, Input.',
  good: 'The microphone works and the level is healthy.',
  loud: 'The microphone works but clips (it hit full scale). Lower Input volume in System Settings, Sound, Input.',
};
