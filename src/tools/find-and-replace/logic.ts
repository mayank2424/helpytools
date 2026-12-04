/** Find and replace. Pure functions, no DOM. */

export interface FindOptions {
  regex?: boolean;
  caseSensitive?: boolean;
  wholeWord?: boolean;
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Build the search pattern, or throw with a readable message when a regular expression is invalid. */
export function buildPattern(find: string, o: FindOptions): RegExp {
  let src = o.regex ? find : escapeRegExp(find);
  if (o.wholeWord) src = `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`;
  const flags = `g${o.caseSensitive ? '' : 'i'}${o.regex ? 'm' : ''}u`;
  try {
    return new RegExp(src, flags);
  } catch (e) {
    const msg = e instanceof Error ? e.message.replace(/^Invalid regular expression: /, '') : String(e);
    throw new Error(`That regular expression is not valid: ${msg}`);
  }
}

export interface Match { index: number; length: number }

/** Every match position, capped so a pattern like "." on a huge text stays fast. */
export function findMatches(text: string, find: string, o: FindOptions, cap = 100_000): { matches: Match[]; total: number; capped: boolean } {
  if (!find) return { matches: [], total: 0, capped: false };
  const re = buildPattern(find, o);
  const matches: Match[] = [];
  let m: RegExpExecArray | null;
  let total = 0;
  while ((m = re.exec(text))) {
    if (m[0].length === 0) { re.lastIndex++; continue; }
    total++;
    if (matches.length < cap) matches.push({ index: m.index, length: m[0].length });
    else return { matches, total, capped: true };
  }
  return { matches, total, capped: false };
}

/** Turn \n, \t and \\ in a replacement into real characters (for regex mode). */
export function unescapeReplacement(s: string): string {
  return s.replace(/\\(n|t|r|\\)/g, (_m, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c === 'r' ? '\r' : '\\'));
}

/**
 * Replace every match. In regex mode the replacement understands $1, $<name> and $& and the escapes \n and \t.
 * In plain mode it is used literally.
 */
export function replaceAll(text: string, find: string, replacement: string, o: FindOptions): { text: string; count: number } {
  if (!find) return { text, count: 0 };
  const re = buildPattern(find, o);
  let count = 0;
  if (o.regex) {
    const rep = unescapeReplacement(replacement);
    const out = text.replace(re, (...args: unknown[]) => {
      const m = args[0] as string;
      if (!m.length) return m;
      count++;
      const hasNamed = typeof args[args.length - 1] === 'object' && args[args.length - 1] !== null;
      const named = (hasNamed ? args[args.length - 1] : undefined) as Record<string, string | undefined> | undefined;
      const tail = hasNamed ? 3 : 2;
      const groups = args.slice(1, args.length - tail) as (string | undefined)[];
      const offset = args[args.length - tail] as number;
      return expandReplacement(rep, m, groups, named, offset, text);
    });
    return { text: out, count };
  }
  const out = text.replace(re, () => { count++; return replacement; });
  return { text: out, count };
}

/** The same $ substitutions String.prototype.replace performs: $$, $&, $`, $', $1 to $99 and $<name>. */
export function expandReplacement(rep: string, match: string, groups: (string | undefined)[], named: Record<string, string | undefined> | undefined, offset: number, input: string): string {
  return rep.replace(/\$(\$|&|`|'|<([^>]*)>|(\d{1,2}))/g, (whole, tok: string, name: string | undefined, num: string | undefined) => {
    if (tok === '$') return '$';
    if (tok === '&') return match;
    if (tok === '`') return input.slice(0, offset);
    if (tok === "'") return input.slice(offset + match.length);
    if (name !== undefined) return named ? named[name] ?? '' : whole;
    if (num !== undefined) {
      let n = Number(num);
      if (n >= 1 && n <= groups.length) return groups[n - 1] ?? '';
      if (num.length === 2) { n = Number(num[0]); if (n >= 1 && n <= groups.length) return (groups[n - 1] ?? '') + num[1]; }
      return whole;
    }
    return whole;
  });
}
