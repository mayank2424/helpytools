/** Metadata values and date fields. Pure logic. */
export interface Meta { title: string; author: string; subject: string; keywords: string; creator: string; producer: string; created: string; modified: string }

/** Date to the value of an <input type=datetime-local> in local time. */
export function toLocalInput(d: Date | null | undefined): string {
  if (!d || Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalInput(v: string): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "a, b;c" -> ["a","b","c"] */
export function splitKeywords(s: string): string[] {
  return s.split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
}
