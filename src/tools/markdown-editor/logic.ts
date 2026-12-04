/** Editing helpers for the Markdown toolbar. Pure functions on (text, selection), no DOM. */

export interface Edit { text: string; start: number; end: number }

/** Wrap the selection in markers (bold, italic, code). Toggles off when already wrapped. */
export function wrap(text: string, start: number, end: number, before: string, after = before, placeholder = 'text'): Edit {
  const sel = text.slice(start, end);
  if (text.slice(start - before.length, start) === before && text.slice(end, end + after.length) === after) {
    const t = text.slice(0, start - before.length) + sel + text.slice(end + after.length);
    return { text: t, start: start - before.length, end: end - before.length };
  }
  const inner = sel || placeholder;
  const t = text.slice(0, start) + before + inner + after + text.slice(end);
  return { text: t, start: start + before.length, end: start + before.length + inner.length };
}

/** Line range covering the selection. */
function lineRange(text: string, start: number, end: number): [number, number] {
  const a = text.lastIndexOf('\n', start - 1) + 1;
  let b = text.indexOf('\n', end > start && text[end - 1] === '\n' ? end - 1 : end);
  if (b < 0) b = text.length;
  return [a, b];
}

/** Add a prefix to every selected line (quote, list), or remove it when every line already has it. */
export function prefixLines(text: string, start: number, end: number, prefix: string | ((i: number) => string)): Edit {
  const [a, b] = lineRange(text, start, end);
  const lines = text.slice(a, b).split('\n');
  const pre = (i: number) => (typeof prefix === 'string' ? prefix : prefix(i));
  const pattern = typeof prefix === 'string' ? null : /^\d+\. /;
  const has = lines.every((l, i) => (pattern ? pattern.test(l) : l.startsWith(pre(i))));
  const out = lines.map((l, i) => (has ? l.replace(pattern || pre(i), '') : pre(i) + l)).join('\n');
  const t = text.slice(0, a) + out + text.slice(b);
  return { text: t, start: a, end: a + out.length };
}

/** Make the current line a heading of the given level (toggles off when already that level). */
export function heading(text: string, start: number, end: number, level: number): Edit {
  const [a, b] = lineRange(text, start, end);
  const line = text.slice(a, b);
  const cur = line.match(/^(#{1,6})\s+/);
  const bare = line.replace(/^#{1,6}\s+/, '');
  const next = cur && cur[1].length === level ? bare : `${'#'.repeat(level)} ${bare}`;
  const t = text.slice(0, a) + next + text.slice(b);
  return { text: t, start: a + next.length - bare.length, end: a + next.length };
}

export function link(text: string, start: number, end: number): Edit {
  const sel = text.slice(start, end) || 'link text';
  const ins = `[${sel}](https://)`;
  const t = text.slice(0, start) + ins + text.slice(end);
  const urlStart = start + sel.length + 3;
  return { text: t, start: urlStart, end: urlStart + 8 };
}

export function insertBlock(text: string, start: number, end: number, block: string, selectFrom = 0, selectLen = 0): Edit {
  const before = text.slice(0, start);
  const lead = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const after = text.slice(end);
  const trail = after.startsWith('\n') ? '' : '\n';
  const t = before + lead + block + trail + after;
  const s = start + lead.length + selectFrom;
  return { text: t, start: s, end: s + selectLen };
}

export function codeBlock(text: string, start: number, end: number): Edit {
  const sel = text.slice(start, end);
  if (sel.includes('\n') || !sel) {
    const body = sel || 'code';
    return insertBlock(text, start, end, `\`\`\`\n${body}\n\`\`\``, 4, body.length);
  }
  return wrap(text, start, end, '`');
}

export const TABLE_TEMPLATE = '| Column 1 | Column 2 |\n| -------- | -------- |\n| Cell     | Cell     |';
