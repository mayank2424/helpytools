/** Campaign links: add utm_ tags to a page address without breaking what is already there. */
export interface Utm { source: string; medium: string; campaign: string; term?: string; content?: string }

export const tidy = (v: string, lower: boolean) => { const t = v.trim().replace(/\s+/g, lower ? '-' : ' '); return lower ? t.toLowerCase() : t; };

export function buildUtm(base: string, utm: Utm, lower = true): { ok: true; url: string } | { ok: false; error: string } {
  const raw = base.trim();
  if (!raw) return { ok: false, error: 'Paste the page address you want to share.' };
  let url: URL;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return { ok: false, error: 'That does not look like a web address. Try something like example.com/page.' }; }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) return { ok: false, error: 'That does not look like a web address. Try something like example.com/page.' };
  if (!utm.source.trim()) return { ok: false, error: 'Add a source, such as newsletter or x.' };
  const set = (k: string, v?: string) => { const t = tidy(v || '', lower); if (t) url.searchParams.set(k, t); else url.searchParams.delete(k); };
  set('utm_source', utm.source); set('utm_medium', utm.medium); set('utm_campaign', utm.campaign); set('utm_term', utm.term); set('utm_content', utm.content);
  return { ok: true, url: url.toString() };
}
