/** Light syntax colouring for code pictures: comments, strings, numbers and common keywords. Language agnostic. */
export type Kind = 'plain' | 'comment' | 'string' | 'number' | 'keyword';
export interface Token { text: string; kind: Kind }

const KEYWORDS = new Set('const let var function return if else for while do switch case break continue class extends new import export from default async await try catch finally throw typeof instanceof in of this null undefined true false def lambda None True False elif pass with as yield public private protected static void int string bool float double struct enum interface type fn mut impl use package func go defer select SELECT FROM WHERE INSERT UPDATE DELETE JOIN'.split(' '));

const RE = /(\/\/.*$|#.*$|\/\*.*?\*\/|--\s.*$)|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g;

export function tokenize(line: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  const plain = (to: number) => { if (to > last) out.push({ text: line.slice(last, to), kind: 'plain' }); };
  for (const m of line.matchAll(RE)) {
    const i = m.index ?? 0;
    const kind: Kind = m[1] ? 'comment' : m[2] ? 'string' : m[3] ? 'number' : KEYWORDS.has(m[4]) ? 'keyword' : 'plain';
    if (kind === 'plain') continue;
    plain(i);
    out.push({ text: m[0], kind });
    last = i + m[0].length;
  }
  plain(line.length);
  return out;
}

export interface Theme { id: string; label: string; bg: string; panel: string; plain: string; comment: string; string: string; number: string; keyword: string }
export const THEMES: Theme[] = [
  { id: 'night', label: 'Night', bg: '#2B4BD6', panel: '#0F172A', plain: '#E2E8F0', comment: '#7C8BA5', string: '#86EFAC', number: '#FDBA74', keyword: '#93C5FD' },
  { id: 'warm', label: 'Warm', bg: '#C2410C', panel: '#FFFCF6', plain: '#2B2219', comment: '#8A7A66', string: '#15803D', number: '#B45309', keyword: '#1D4ED8' },
  { id: 'mono', label: 'Mono', bg: '#E5E7EB', panel: '#FFFFFF', plain: '#111827', comment: '#6B7280', string: '#374151', number: '#111827', keyword: '#111827' },
  { id: 'forest', label: 'Forest', bg: '#14532D', panel: '#0B1F14', plain: '#E7F5EC', comment: '#6F9480', string: '#FDE68A', number: '#F9A8D4', keyword: '#86EFAC' },
];

/** Tabs become two spaces, trailing blank lines go, and very long input is capped so the picture stays usable. */
export function prepare(code: string, maxLines = 120): string[] {
  const lines = code.replace(/\r/g, '').replace(/\t/g, '  ').split('\n');
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.slice(0, maxLines);
}
