/** Merge planning: which pages of which file, in order. Pure logic. */
import { parseRanges } from './shared/ranges';

export interface MergeEntry { name: string; pageCount: number; range: string }
export interface MergePlan { parts: { index: number; pages: number[] }[]; total: number; error?: string }

export function planMerge(entries: MergeEntry[]): MergePlan {
  const parts: MergePlan['parts'] = [];
  let total = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const r = e.range.trim();
    if (!r || /^all$/i.test(r)) {
      parts.push({ index: i, pages: Array.from({ length: e.pageCount }, (_, k) => k + 1) });
    } else {
      const p = parseRanges(r, e.pageCount);
      if (p.error) return { parts: [], total: 0, error: `${e.name}: ${p.error}` };
      parts.push({ index: i, pages: p.pages });
    }
    total += parts[parts.length - 1].pages.length;
  }
  return { parts, total };
}

/** Output name: the first file's name with "-merged", or "merged.pdf". */
export function mergedName(names: string[]): string {
  if (!names.length) return 'merged.pdf';
  const base = names[0].replace(/\.pdf$/i, '');
  return `${base}-merged.pdf`;
}
