/** Metronome timing: a look-ahead scheduler (pure), accent patterns and tap tempo. */

export const MIN_BPM = 20;
export const MAX_BPM = 300;
export const clampBpm = (b: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(b)));

export interface Meter { id: string; label: string; beats: number; accents: number[] }

/** Beats are 0-based. accents: 2 = bar accent, 1 = group accent. */
export const METERS: Meter[] = [
  { id: '2/4', label: '2/4', beats: 2, accents: [0] },
  { id: '3/4', label: '3/4', beats: 3, accents: [0] },
  { id: '4/4', label: '4/4', beats: 4, accents: [0] },
  { id: '5/4', label: '5/4', beats: 5, accents: [0, 3] },
  { id: '6/8', label: '6/8', beats: 6, accents: [0, 3] },
  { id: '7/8', label: '7/8 (2+2+3)', beats: 7, accents: [0, 2, 4] },
  { id: '9/8', label: '9/8', beats: 9, accents: [0, 3, 6] },
  { id: '12/8', label: '12/8', beats: 12, accents: [0, 3, 6, 9] },
];

export type Level = 'bar' | 'group' | 'beat' | 'sub';

export function levelOf(meter: Meter, beat: number, sub: number, accentFirst: boolean): Level {
  if (sub > 0) return 'sub';
  if (beat === 0 && accentFirst) return 'bar';
  if (beat !== 0 && meter.accents.includes(beat)) return 'group';
  return 'beat';
}

export interface Tick { time: number; beat: number; sub: number }

export interface SchedState { next: number; beat: number; sub: number }

/**
 * Return every tick due before `until` (audio clock seconds) and advance the state. Each tick is placed
 * exactly one interval after the last, so timing does not drift with timer jitter.
 */
export function schedule(state: SchedState, until: number, bpm: number, beatsPerBar: number, subdivisions = 1): Tick[] {
  const ticks: Tick[] = [];
  const step = 60 / bpm / subdivisions;
  while (state.next < until) {
    ticks.push({ time: state.next, beat: state.beat, sub: state.sub });
    state.next += step;
    state.sub++;
    if (state.sub >= subdivisions) { state.sub = 0; state.beat = (state.beat + 1) % beatsPerBar; }
  }
  return ticks;
}

/** Tap tempo: BPM from recent tap times (ms). Taps more than 2 s apart start a new run. */
export function tapTempo(taps: number[]): number | null {
  const run: number[] = [];
  for (const t of taps) { if (run.length && t - run[run.length - 1] > 2000) run.length = 0; run.push(t); }
  const recent = run.slice(-8);
  if (recent.length < 2) return null;
  const intervals = recent.slice(1).map((t, i) => t - recent[i]);
  const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  return clampBpm(60000 / avg);
}

/** Italian tempo marking for a BPM (approximate, common ranges). */
export function tempoName(bpm: number): string {
  if (bpm < 40) return 'Grave';
  if (bpm < 60) return 'Largo';
  if (bpm < 66) return 'Larghetto';
  if (bpm < 76) return 'Adagio';
  if (bpm < 108) return 'Andante';
  if (bpm < 120) return 'Moderato';
  if (bpm < 168) return 'Allegro';
  if (bpm < 200) return 'Presto';
  return 'Prestissimo';
}
