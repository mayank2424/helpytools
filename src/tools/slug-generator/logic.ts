/** URL slugs with transliteration. Pure functions, no DOM. */

const MAP: Record<string, string> = {
  // Latin letters that do not decompose into a base letter plus accent.
  ß: 'ss', æ: 'ae', Æ: 'AE', ø: 'o', Ø: 'O', œ: 'oe', Œ: 'OE', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ð: 'd', Ð: 'D', þ: 'th', Þ: 'TH', ı: 'i', ħ: 'h', ŧ: 't', ĸ: 'k', ŋ: 'ng',
  // Cyrillic (common scientific style).
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'yi', є: 'ye', ґ: 'g',
  // Greek.
  α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
  // Symbols that carry meaning in titles.
  '&': ' and ', '@': ' at ', '%': ' percent ', '+': ' plus ', '€': ' euro ', '$': ' dollar ', '£': ' pound ',
};

export const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'of', 'in', 'on', 'at', 'to', 'for', 'by', 'with', 'is', 'are', 'from']);

/** Replace accented and non-Latin letters with plain Latin ones where a common mapping exists. */
export function transliterate(text: string): string {
  const look = (ch: string): string | undefined => {
    const lower = ch.toLowerCase();
    const m = MAP[ch] ?? MAP[lower];
    if (m === undefined) return undefined;
    return ch !== lower && m ? m.charAt(0).toUpperCase() + m.slice(1) : m;
  };
  let out = '';
  for (const ch of text) {
    const direct = look(ch);
    if (direct !== undefined) { out += direct; continue; }
    // Accented letters: drop the accent, then try the map again (Greek tonos, Latin acute and so on).
    const bare = ch.normalize('NFD').replace(/\p{M}/gu, '');
    out += look(bare) ?? bare.normalize('NFKD').replace(/\p{M}/gu, '');
  }
  return out;
}

export interface SlugOptions { separator?: string; lowercase?: boolean; maxLength?: number; removeStopWords?: boolean; transliterate?: boolean }

export function slugify(text: string, o: SlugOptions = {}): string {
  const sep = o.separator ?? '-';
  let t = o.transliterate === false ? text.normalize('NFC') : transliterate(text);
  t = t.replace(/['’]/g, '');
  if (o.lowercase !== false) t = t.toLowerCase();
  let words = t.split(o.transliterate === false ? /[^\p{L}\p{N}]+/u : /[^A-Za-z0-9]+/).filter(Boolean);
  if (o.removeStopWords) {
    const kept = words.filter((w) => !STOP.has(w.toLowerCase()));
    if (kept.length) words = kept;
  }
  let slug = words.join(sep);
  const max = o.maxLength ?? 0;
  if (max > 0 && slug.length > max) {
    const cut = slug.slice(0, max + 1);
    const at = sep ? cut.lastIndexOf(sep) : -1;
    slug = at > 0 ? cut.slice(0, at) : slug.slice(0, max);
  }
  return slug;
}
