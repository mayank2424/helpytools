/** OCR result helpers. Pure, unit tested. */

/** Tidy OCR text: trim line ends, at most one blank line in a row, no leading or trailing blank lines. */
export function cleanOcrText(t: string): string {
  return t.replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export const countWords = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** Confidence (0 to 100) as a short label. */
export function confidenceLabel(c: number): string {
  const v = Math.round(Math.max(0, Math.min(100, c)));
  return `${v}% ${v >= 85 ? 'high' : v >= 60 ? 'fair' : 'low'}`;
}

/** Average confidence weighted by the number of words in each image (images without words are skipped). */
export function averageConfidence(items: { confidence: number; words: number }[]): number {
  const n = items.reduce((s, i) => s + i.words, 0);
  if (!n) return 0;
  return Math.round(items.reduce((s, i) => s + i.confidence * i.words, 0) / n);
}

/** One text file for many images: each image's text under its file name. */
export function combine(items: { name: string; text: string }[]): string {
  if (items.length === 1) return `${items[0].text}\n`;
  return items.map((i) => `${i.name}\n${'-'.repeat(Math.min(40, i.name.length))}\n${i.text || '(no text found)'}\n`).join('\n');
}
