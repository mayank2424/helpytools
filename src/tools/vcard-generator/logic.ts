/** vCard 3.0 (RFC 2426) writer: escaping, CRLF line ends and folding at 75 octets. No DOM. */

export interface Contact {
  first: string; last: string; org: string; title: string;
  mobile: string; workPhone: string; email: string; website: string;
  street: string; city: string; region: string; postcode: string; country: string;
  birthday: string; note: string;
}

export const emptyContact = (): Contact => ({ first: '', last: '', org: '', title: '', mobile: '', workPhone: '', email: '', website: '', street: '', city: '', region: '', postcode: '', country: '', birthday: '', note: '' });

/** Escape a TEXT value: backslash, semicolon, comma and new lines. */
export const escapeText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

/** Fold a content line so no physical line is longer than 75 octets, never splitting a UTF-8 character. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let cur = '';
  let curBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (curBytes + n > limit) { parts.push(cur); cur = ''; curBytes = 0; limit = 74; }
    cur += ch; curBytes += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

export const fullName = (c: Contact) => [c.first.trim(), c.last.trim()].filter(Boolean).join(' ') || c.org.trim();

export function buildVCard(c: Contact): string {
  const t = (s: string) => escapeText(s.trim());
  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  lines.push(`N:${t(c.last)};${t(c.first)};;;`);
  lines.push(`FN:${t(fullName(c))}`);
  if (c.org.trim()) lines.push(`ORG:${t(c.org)}`);
  if (c.title.trim()) lines.push(`TITLE:${t(c.title)}`);
  if (c.mobile.trim()) lines.push(`TEL;TYPE=CELL,VOICE:${c.mobile.trim()}`);
  if (c.workPhone.trim()) lines.push(`TEL;TYPE=WORK,VOICE:${c.workPhone.trim()}`);
  if (c.email.trim()) lines.push(`EMAIL;TYPE=INTERNET,PREF:${c.email.trim()}`);
  if (c.website.trim()) lines.push(`URL:${normaliseUrl(c.website)}`);
  if ([c.street, c.city, c.region, c.postcode, c.country].some((s) => s.trim())) lines.push(`ADR;TYPE=WORK:;;${t(c.street)};${t(c.city)};${t(c.region)};${t(c.postcode)};${t(c.country)}`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(c.birthday.trim())) lines.push(`BDAY:${c.birthday.trim()}`);
  if (c.note.trim()) lines.push(`NOTE:${t(c.note)}`);
  lines.push('END:VCARD');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/** "example.com" -> "https://example.com". */
export const normaliseUrl = (u: string) => { const s = u.trim(); return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`; };

/** Plain problems with the contact, empty when it is fine to save. */
export function contactProblems(c: Contact): string[] {
  const out: string[] = [];
  if (!fullName(c)) out.push('Add a name or an organisation.');
  if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) out.push('The email address does not look right. It should be like name@example.com.');
  for (const [label, v] of [['mobile', c.mobile], ['work phone', c.workPhone]] as const) if (v.trim() && !/^\+?[0-9 ()./-]{3,}$/.test(v.trim())) out.push(`The ${label} number should only have digits, spaces and + ( ) - characters.`);
  return out;
}

/** File name for the .vcf: "Ada Lovelace" -> "Ada-Lovelace.vcf". */
export const vcfName = (c: Contact) => `${(fullName(c) || 'contact').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '') || 'contact'}.vcf`;
