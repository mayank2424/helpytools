/** Page by page word diff. Pure logic. */
import { diffWords, type Change } from 'diff';

export interface PageDiff { page: number; status: 'same' | 'changed' | 'added' | 'removed'; parts: Change[]; added: number; removed: number }

const words = (s: string) => (s.match(/\S+/g) || []).length;

export function comparePages(a: string[], b: string[]): PageDiff[] {
  const out: PageDiff[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    if (x === undefined) { out.push({ page: i + 1, status: 'added', parts: [{ value: y, added: true, removed: false, count: 1 }], added: words(y), removed: 0 }); continue; }
    if (y === undefined) { out.push({ page: i + 1, status: 'removed', parts: [{ value: x, added: false, removed: true, count: 1 }], added: 0, removed: words(x) }); continue; }
    if (x === y) { out.push({ page: i + 1, status: 'same', parts: [{ value: x, added: false, removed: false, count: 1 }], added: 0, removed: 0 }); continue; }
    const parts = diffWords(x, y);
    out.push({ page: i + 1, status: 'changed', parts, added: parts.filter((p) => p.added).reduce((n, p) => n + words(p.value), 0), removed: parts.filter((p) => p.removed).reduce((n, p) => n + words(p.value), 0) });
  }
  return out;
}

/** Plain text report: [-removed-] and {+added+} marks, unchanged pages listed briefly. */
export function report(nameA: string, nameB: string, diffs: PageDiff[]): string {
  const lines = [`Comparison of ${nameA} (old) and ${nameB} (new)`, `Removed text is shown as [-text-], added text as {+text+}.`, ''];
  for (const d of diffs) {
    if (d.status === 'same') { lines.push(`Page ${d.page}: no change`, ''); continue; }
    lines.push(`Page ${d.page}: ${d.status === 'added' ? 'only in the new file' : d.status === 'removed' ? 'only in the old file' : `${d.added} words added, ${d.removed} removed`}`);
    lines.push(d.parts.map((p) => (p.added ? `{+${p.value}+}` : p.removed ? `[-${p.value}-]` : p.value)).join(''), '');
  }
  return lines.join('\n');
}
