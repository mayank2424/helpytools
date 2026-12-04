/** Rebuild lines and paragraphs from positioned text runs (pdf.js text items). Pure logic. */
export interface Run { str: string; x: number; y: number; w: number; h: number; eol?: boolean }
export interface Para { text: string; size: number }

/** Runs in content order to lines: a new line starts when the baseline moves or the text jumps back left. */
export function runsToLines(runs: Run[]): { text: string; x: number; y: number; size: number }[] {
  const lines: { text: string; x: number; y: number; size: number; end: number }[] = [];
  let cur: (typeof lines)[number] | null = null;
  for (const r of runs) {
    if (!r.str && !r.eol) continue;
    const size = r.h || 10;
    const sameLine = cur && Math.abs(r.y - cur.y) < Math.max(cur.size, size) * 0.5 && r.x >= cur.end - size * 0.5;
    if (!cur || !sameLine) {
      if (r.str.trim() === '' && !cur) continue;
      cur = { text: r.str, x: r.x, y: r.y, size, end: r.x + r.w };
      lines.push(cur);
    } else {
      const gap = r.x - cur.end;
      const needsSpace = gap > size * 0.15 && !/\s$/.test(cur.text) && !/^\s/.test(r.str);
      cur.text += (needsSpace ? ' ' : '') + r.str;
      cur.end = Math.max(cur.end, r.x + r.w);
      cur.size = Math.max(cur.size, size);
    }
    if (r.eol) cur = null;
  }
  return lines.map(({ text, x, y, size }) => ({ text: text.replace(/\s+/g, ' ').trim(), x, y, size })).filter((l) => l.text);
}

const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };

/** Lines to paragraphs: a bigger vertical gap than usual, a change of size, or a jump up the page starts a new one. */
export function linesToParas(lines: { text: string; x: number; y: number; size: number }[]): Para[] {
  const gaps: number[] = [];
  // The usual line step is taken from the tighter gaps between lines of the same size (blank-line gaps are the outliers).
  for (let i = 1; i < lines.length; i++) { const g = lines[i - 1].y - lines[i].y; if (g > 0 && Math.abs(lines[i - 1].size - lines[i].size) < 0.5) gaps.push(g); }
  const sorted = gaps.sort((a, b) => a - b);
  const typical = sorted[Math.floor(sorted.length / 4)] || 14;
  const paras: Para[] = [];
  let cur: Para | null = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const prev = lines[i - 1];
    const gap = prev ? prev.y - l.y : 0;
    const breakHere = !cur || gap > typical * 1.45 || gap < 0 || Math.abs(l.size - (prev?.size || l.size)) > l.size * 0.2;
    if (breakHere) { cur = { text: l.text, size: l.size }; paras.push(cur); }
    else {
      cur!.text = /-$/.test(cur!.text) && /^[a-z]/.test(l.text) ? cur!.text.slice(0, -1) + l.text : `${cur!.text} ${l.text}`;
    }
  }
  return paras;
}

export function toPlain(pages: Para[][]): string {
  // Pages are separated by a form feed, the usual page break in plain text.
  return `${pages.map((p) => p.map((x) => x.text).join('\n\n')).join('\n\n\f\n\n').trim()}\n`;
}

export function toMarkdown(pages: Para[][], title?: string): string {
  const all = pages.flat().map((p) => p.size);
  const body = median(all) || 10;
  const out: string[] = [];
  if (title) out.push(`# ${title}`);
  pages.forEach((p, i) => {
    out.push(`## Page ${i + 1}`);
    if (!p.length) out.push('_No text on this page._');
    for (const para of p) out.push(para.size > body * 1.3 && para.text.length < 120 ? `### ${para.text}` : para.text.replace(/([\\`*_[\]#])/g, '\\$1'));
  });
  return out.join('\n\n') + '\n';
}
