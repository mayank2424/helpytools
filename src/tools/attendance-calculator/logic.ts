/** Attendance maths: where you stand against a target percentage, and how many classes you can miss or must attend. */
export interface Attendance { ok: boolean; percent: number; canMiss: number; mustAttend: number }

const round = (x: number) => Math.round(x * 100) / 100;

export function attendance(attended: number, total: number, target: number): Attendance {
  const bad = { ok: false, percent: 0, canMiss: 0, mustAttend: 0 };
  if (![attended, total, target].every(Number.isFinite) || total <= 0 || attended < 0 || attended > total || target <= 0 || target > 100) return bad;
  const percent = round((attended / total) * 100);
  const need = target / 100;
  if (attended / total >= need - 1e-12) {
    // Largest k with attended / (total + k) >= target.
    return { ok: true, percent, canMiss: Math.max(0, Math.floor(attended / need - total + 1e-9)), mustAttend: 0 };
  }
  if (target >= 100) return { ok: true, percent, canMiss: 0, mustAttend: Infinity };
  // Smallest n with (attended + n) / (total + n) >= target.
  return { ok: true, percent, canMiss: 0, mustAttend: Math.ceil((need * total - attended) / (1 - need) - 1e-9) };
}
