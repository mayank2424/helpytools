/** GPA maths: credit-weighted average of grade points, optionally folded into an earlier GPA. */
export interface Row { points: number; credits: number }
export interface Gpa { gpa: number; credits: number; qualityPoints: number }
export type Scale = '4' | '10';

/** Common US letter grades on the 4.0 scale. Colleges differ slightly; A+ is counted as 4.0 here. */
export const LETTER_POINTS: Record<string, number> = { 'A+': 4, A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, 'D-': 0.7, F: 0 };

const r2 = (x: number) => Math.round(x * 100) / 100;

/** A letter (4.0 scale) or a number up to the scale's top. */
export function gradePoints(raw: string, scale: Scale): number | null {
  const t = raw.trim().toUpperCase();
  if (scale === '4' && t in LETTER_POINTS) return LETTER_POINTS[t];
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n <= Number(scale) ? n : null;
}

export function gpa(rows: Row[], earlier?: { gpa: number; credits: number }): Gpa | null {
  let qp = 0, cr = 0;
  for (const r of rows) if (Number.isFinite(r.points) && Number.isFinite(r.credits) && r.credits > 0) { qp += r.points * r.credits; cr += r.credits; }
  if (earlier && earlier.credits > 0 && Number.isFinite(earlier.gpa)) { qp += earlier.gpa * earlier.credits; cr += earlier.credits; }
  if (cr <= 0) return null;
  return { gpa: r2(qp / cr), credits: r2(cr), qualityPoints: r2(qp) };
}
