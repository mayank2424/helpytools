/** Stopwatch maths: formatting, laps and CSV export. */

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Elapsed time as 00:01.50, or 1:02:03.45 past an hour. Truncates to hundredths (a stopwatch never rounds up). */
export function formatElapsed(ms: number): string {
  const cs = Math.floor(Math.max(0, ms) / 10 + 1e-9);
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = cs % 100;
  return h ? `${h}:${pad(m)}:${pad(s)}.${pad(c)}` : `${pad(m)}:${pad(s)}.${pad(c)}`;
}

/** Elapsed time from a running clock: what was banked before plus the current run. */
export function elapsed(banked: number, startedAt: number | null, now: number): number {
  return banked + (startedAt === null ? 0 : Math.max(0, now - startedAt));
}

export interface LapRow {
  /** 1-based lap number. */
  n: number;
  /** This lap on its own, in ms. */
  lap: number;
  /** Total time when the lap button was pressed (the split), in ms. */
  split: number;
}

/** Turn the list of split times (total elapsed at each Lap press) into lap rows. */
export function lapRows(splits: number[]): LapRow[] {
  return splits.map((split, i) => ({ n: i + 1, lap: split - (i ? splits[i - 1] : 0), split }));
}

/** Indexes of the fastest and slowest laps (only meaningful from two laps up). Ties go to the earliest lap. */
export function extremes(rows: LapRow[]): { fastest: number; slowest: number } | null {
  if (rows.length < 2) return null;
  let fastest = 0, slowest = 0;
  rows.forEach((r, i) => {
    if (r.lap < rows[fastest].lap) fastest = i;
    if (r.lap > rows[slowest].lap) slowest = i;
  });
  return { fastest, slowest };
}

/** CSV with readable times and exact milliseconds, one row per lap. */
export function lapsCsv(rows: LapRow[]): string {
  const lines = ['Lap,Lap time,Split time,Lap ms,Split ms'];
  for (const r of rows) lines.push(`${r.n},${formatElapsed(r.lap)},${formatElapsed(r.split)},${Math.round(r.lap)},${Math.round(r.split)}`);
  return `${lines.join('\r\n')}\r\n`;
}

/** Average lap length in ms (0 with no laps). */
export function averageLap(rows: LapRow[]): number {
  return rows.length ? rows.reduce((a, r) => a + r.lap, 0) / rows.length : 0;
}
