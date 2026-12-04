/** Timecode maths in whole frames (non drop frame): parse HH:MM:SS:FF, add clips up, format back. */
export const RATES = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];

/** The whole number of frames counted per second of timecode (23.976 counts 24, 29.97 counts 30). */
export const nominal = (fps: number) => Math.round(fps);

export function parseTimecode(tc: string, fps: number): number | null {
  const t = tc.trim();
  if (!t) return null;
  const parts = t.split(/[:;.]/).map((x) => x.trim());
  if (parts.length > 4 || parts.some((x) => !/^\d+$/.test(x))) return null;
  const n = parts.map(Number);
  while (n.length < 4) n.unshift(0);
  const [h, m, s, f] = n;
  const base = nominal(fps);
  if (m > 59 || s > 59 || f >= base) return null;
  return ((h * 60 + m) * 60 + s) * base + f;
}

const two = (n: number) => String(n).padStart(2, '0');

export function formatTimecode(frames: number, fps: number): string {
  const base = nominal(fps);
  const neg = frames < 0;
  let f = Math.abs(Math.round(frames));
  const ff = f % base; f = (f - ff) / base;
  const ss = f % 60; f = (f - ss) / 60;
  const mm = f % 60; const hh = (f - mm) / 60;
  return `${neg ? '-' : ''}${two(hh)}:${two(mm)}:${two(ss)}:${two(ff)}`;
}

/** Real running time in seconds: frames divided by the true frame rate. */
export const realSeconds = (frames: number, fps: number) => frames / fps;

export function sumLines(text: string, fps: number): { frames: number; count: number; bad: number[] } {
  let frames = 0, count = 0;
  const bad: number[] = [];
  text.split('\n').forEach((line, i) => {
    const raw = line.trim();
    if (!raw) return;
    const minus = raw.startsWith('-');
    const v = parseTimecode(minus ? raw.slice(1) : raw, fps);
    if (v === null) { bad.push(i + 1); return; }
    frames += minus ? -v : v; count++;
  });
  return { frames, count, bad };
}
