/** Volume planning: what gain a mode needs and whether the result will clip. */

export type VolumeMode = 'gain' | 'peak' | 'loudness';

export const LOUDNESS_TARGETS = [
  { value: '-14', label: '-14 LUFS (Spotify, YouTube and most streaming)' },
  { value: '-16', label: '-16 LUFS (podcasts, Apple Podcasts guidance)' },
  { value: '-23', label: '-23 LUFS (EBU R 128 broadcast)' },
  { value: '-24', label: '-24 LUFS (ATSC A/85 US broadcast)' },
];

/** Gain in dB a mode will apply to a file with this peak and loudness (null if it cannot be measured). */
export function plannedGain(mode: VolumeMode, value: number, peakDb: number, lufs: number, ceiling?: number): number | null {
  let g: number;
  if (mode === 'gain') g = value;
  else if (mode === 'peak') { if (!Number.isFinite(peakDb)) return null; g = value - peakDb; }
  else { if (!Number.isFinite(lufs)) return null; g = value - lufs; }
  if (ceiling !== undefined && mode !== 'gain' && Number.isFinite(peakDb) && peakDb + g > ceiling) g = ceiling - peakDb;
  return g;
}

/** Peak after gain, and whether it goes over full scale (clips). */
export function predictPeak(peakDb: number, gainDb: number): { peakDb: number; clips: boolean } {
  const p = peakDb + gainDb;
  return { peakDb: p, clips: p > 0.0001 };
}
