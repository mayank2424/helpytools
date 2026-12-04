/** Split long text into numbered posts that fit a character limit, breaking at paragraphs, sentences, then words. */
export const LIMITS = [
  { id: 'x', label: 'X (280)', limit: 280 },
  { id: 'bluesky', label: 'Bluesky (300)', limit: 300 },
  { id: 'threads', label: 'Threads (500)', limit: 500 },
  { id: 'mastodon', label: 'Mastodon (500)', limit: 500 },
];

const len = (s: string) => Array.from(s).length;

function pieces(text: string, room: number): string[] {
  const out: string[] = [];
  let cur = '';
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  const add = (unit: string, glue: string) => {
    if (len(unit) > room) {
      // One unit is too long: fall back to words, then to a hard cut.
      for (const w of unit.split(/\s+/)) {
        if (len(w) > room) { push(); const chars = Array.from(w); for (let i = 0; i < chars.length; i += room) out.push(chars.slice(i, i + room).join('')); continue; }
        if (cur && len(cur) + 1 + len(w) > room) push();
        cur = cur ? `${cur} ${w}` : w;
      }
      return;
    }
    if (cur && len(cur) + len(glue) + len(unit) > room) push();
    cur = cur ? `${cur}${glue}${unit}` : unit;
  };
  for (const para of text.replace(/\r/g, '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)) {
    if (len(para) <= room) { add(para, '\n\n'); continue; }
    const sentences = para.match(/[^.!?。]+[.!?。]+["')\]]*\s*|[^.!?。]+$/g) || [para];
    sentences.map((s) => s.trim()).filter(Boolean).forEach((s, i) => add(s, i === 0 ? '\n\n' : ' '));
  }
  push();
  return out;
}

export function splitThread(text: string, limit: number, numbering = true): string[] {
  if (!text.trim() || !(limit >= 20)) return [];
  if (!numbering) return pieces(text, limit);
  if (len(text.trim()) <= limit) return [text.trim()];
  // The counter (" 3/12") takes room, and how much depends on the total, so settle on a total that fits.
  let total = 1;
  for (let i = 0; i < 6; i++) {
    const suffix = len(` ${total}/${total}`);
    const parts = pieces(text, limit - suffix);
    if (parts.length <= total || String(parts.length).length === String(total).length) return parts.map((p, n) => `${p} ${n + 1}/${parts.length}`);
    total = parts.length;
  }
  const parts = pieces(text, limit - len(` ${total}/${total}`));
  return parts.map((p, n) => `${p} ${n + 1}/${parts.length}`);
}

export const count = len;
