/** Page number labels. Pure logic. */
export type NumberFormat = 'n' | 'page-n' | 'page-n-of' | 'n-of' | 'n-slash';

export const FORMATS: { value: NumberFormat; label: string }[] = [
  { value: 'n', label: '1' },
  { value: 'page-n', label: 'Page 1' },
  { value: 'page-n-of', label: 'Page 1 of 9' },
  { value: 'n-of', label: '1 of 9' },
  { value: 'n-slash', label: '1 / 9' },
];

export function numberLabel(fmt: NumberFormat, n: number, total: number): string {
  switch (fmt) {
    case 'page-n': return `Page ${n}`;
    case 'page-n-of': return `Page ${n} of ${total}`;
    case 'n-of': return `${n} of ${total}`;
    case 'n-slash': return `${n} / ${total}`;
    default: return String(n);
  }
}

/** One label per page (null = no number), honouring the start number and skip-first. */
export function numberPlan(pageCount: number, fmt: NumberFormat, start: number, skipFirst: boolean): (string | null)[] {
  const numbered = skipFirst ? pageCount - 1 : pageCount;
  const last = start + numbered - 1;
  return Array.from({ length: pageCount }, (_, i) => {
    if (skipFirst && i === 0) return null;
    const n = start + i - (skipFirst ? 1 : 0);
    return numberLabel(fmt, n, last);
  });
}
