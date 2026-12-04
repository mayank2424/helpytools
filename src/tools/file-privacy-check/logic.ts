/** Pure helpers for the file privacy check: what kind of file, and which embedded fields matter. No DOM. */

export type Kind = 'image' | 'pdf' | 'office' | 'odf' | 'media' | 'zip' | 'unknown';
export type Risk = 'high' | 'medium' | 'low';
export interface Item { label: string; value: string; risk: Risk }
export interface Group { title: string; items: Item[] }
export interface Report { kind: Kind; format: string; groups: Group[]; notes: string[]; cleaner?: { slug: string; label: string } }

const at = (b: Uint8Array, o: number, s: string) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));

export function classify(b: Uint8Array, name = ''): { kind: Kind; format: string } {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'image', format: 'JPEG image' };
  if (at(b, 0, '\x89PNG')) return { kind: 'image', format: 'PNG image' };
  if (at(b, 0, 'RIFF') && at(b, 8, 'WEBP')) return { kind: 'image', format: 'WebP image' };
  if (at(b, 0, 'II*\x00') || at(b, 0, 'MM\x00*')) return { kind: 'image', format: /\.(dng|cr2|nef|arw)$/i.test(name) ? 'Raw camera image' : 'TIFF image' };
  if (at(b, 0, 'GIF8')) return { kind: 'image', format: 'GIF image' };
  if (at(b, 4, 'ftyp')) {
    const brand = String.fromCharCode(...b.subarray(8, 12));
    if (/^(heic|heix|hevc|heim|heis|mif1|msf1|avif)$/.test(brand)) return { kind: 'image', format: brand === 'avif' ? 'AVIF image' : 'HEIC image' };
    if (brand === 'qt  ') return { kind: 'media', format: 'QuickTime movie' };
    if (/^M4[ABP]/.test(brand)) return { kind: 'media', format: 'MPEG-4 audio' };
    return { kind: 'media', format: 'MPEG-4 video' };
  }
  if (at(b, 0, '%PDF')) return { kind: 'pdf', format: 'PDF document' };
  if (at(b, 0, 'PK\x03\x04')) return { kind: 'zip', format: 'ZIP container' };
  if (at(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { kind: 'media', format: 'MP3 audio' };
  if (at(b, 0, 'fLaC')) return { kind: 'media', format: 'FLAC audio' };
  if (at(b, 0, 'OggS')) return { kind: 'media', format: 'Ogg audio' };
  if (at(b, 0, 'RIFF') && at(b, 8, 'WAVE')) return { kind: 'media', format: 'WAV audio' };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { kind: 'media', format: 'Matroska or WebM' };
  return { kind: 'unknown', format: 'Unknown' };
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const unxml = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()]);

/** Text of the first <prefix:tag ...>text</prefix:tag> in an XML string, whatever the prefix. */
export function xmlText(xml: string, tag: string): string | undefined {
  const m = new RegExp(`<(?:[A-Za-z0-9]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9]+:)?${tag}>`).exec(xml);
  const v = m ? unxml(m[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() : '';
  return v || undefined;
}

/** Every distinct value of an attribute such as w:author. */
export function attrValues(xml: string, attr: string): string[] {
  const out = new Set<string>();
  for (const m of xml.matchAll(new RegExp(`\\s${attr}="([^"]*)"`, 'g'))) { const v = unxml(m[1]).trim(); if (v) out.add(v); }
  return [...out];
}

const push = (items: Item[], label: string, value: string | undefined, risk: Risk) => { if (value) items.push({ label, value, risk }); };

/** Office Open XML (docx, xlsx, pptx): docProps/core.xml, app.xml, custom.xml, comments and tracked changes. */
export function officeReport(files: Record<string, string>): Group[] {
  const groups: Group[] = [];
  const core = files['docProps/core.xml'] || '';
  const app = files['docProps/app.xml'] || '';
  const people: Item[] = [];
  push(people, 'Author', xmlText(core, 'creator'), 'high');
  push(people, 'Last saved by', xmlText(core, 'lastModifiedBy'), 'high');
  push(people, 'Company', xmlText(app, 'Company'), 'high');
  push(people, 'Manager', xmlText(app, 'Manager'), 'high');
  if (people.length) groups.push({ title: 'People and organisation', items: people });
  const doc: Item[] = [];
  push(doc, 'Title', xmlText(core, 'title'), 'medium');
  push(doc, 'Subject', xmlText(core, 'subject'), 'medium');
  push(doc, 'Keywords', xmlText(core, 'keywords'), 'medium');
  push(doc, 'Description', xmlText(core, 'description'), 'medium');
  push(doc, 'Category', xmlText(core, 'category'), 'low');
  push(doc, 'Created', xmlText(core, 'created'), 'medium');
  push(doc, 'Modified', xmlText(core, 'modified'), 'medium');
  push(doc, 'Last printed', xmlText(core, 'lastPrinted'), 'low');
  push(doc, 'Revision', xmlText(core, 'revision'), 'low');
  const mins = xmlText(app, 'TotalTime');
  push(doc, 'Total editing time', mins && mins !== '0' ? `${mins} minutes` : undefined, 'low');
  push(doc, 'Template', xmlText(app, 'Template'), 'low');
  push(doc, 'Hyperlink base', xmlText(app, 'HyperlinkBase'), 'medium');
  const appName = [xmlText(app, 'Application'), xmlText(app, 'AppVersion')].filter(Boolean).join(' ');
  push(doc, 'Made with', appName || undefined, 'low');
  if (doc.length) groups.push({ title: 'Document properties', items: doc });
  const custom = files['docProps/custom.xml'];
  if (custom) {
    const items: Item[] = [];
    for (const m of custom.matchAll(/<property[^>]*\sname="([^"]*)"[^>]*>([\s\S]*?)<\/property>/g)) push(items, unxml(m[1]), unxml(m[2].replace(/<[^>]+>/g, '')).trim() || '(empty)', 'medium');
    if (items.length) groups.push({ title: 'Custom properties', items });
  }
  const review: Item[] = [];
  const commentFiles = Object.keys(files).filter((n) => /^(word\/comments\.xml|xl\/comments\d*\.xml|xl\/threadedComments\/.*\.xml|ppt\/comments\/.*\.xml)$/.test(n));
  const commentAuthors = new Set<string>();
  let commentCount = 0;
  for (const n of commentFiles) {
    const x = files[n];
    commentCount += (x.match(/<(?:w:comment|comment|p:cm|ThreadedComment|threadedComment)[\s>]/g) || []).length;
    attrValues(x, 'w:author').forEach((a) => commentAuthors.add(a));
    for (const m of x.matchAll(/<author>([^<]*)<\/author>/g)) if (m[1].trim()) commentAuthors.add(unxml(m[1]).trim());
  }
  if (files['ppt/commentAuthors.xml']) attrValues(files['ppt/commentAuthors.xml'], 'name').forEach((a) => commentAuthors.add(a));
  if (files['xl/persons/person.xml']) attrValues(files['xl/persons/person.xml'], 'displayName').forEach((a) => commentAuthors.add(a));
  push(review, 'Comments', commentCount ? String(commentCount) : undefined, 'high');
  push(review, 'Comment authors', commentAuthors.size ? [...commentAuthors].join(', ') : undefined, 'high');
  const body = files['word/document.xml'] || '';
  const ins = (body.match(/<w:ins\s/g) || []).length, del = (body.match(/<w:del\s/g) || []).length;
  push(review, 'Tracked changes', ins + del ? `${ins} insertions, ${del} deletions still in the file` : undefined, 'high');
  const editors = attrValues(body, 'w:author');
  push(review, 'Change authors', editors.length ? editors.join(', ') : undefined, 'high');
  if (review.length) groups.push({ title: 'Review history', items: review });
  return groups;
}

/** OpenDocument (odt, ods, odp): meta.xml. */
export function odfReport(meta: string): Group[] {
  const items: Item[] = [];
  push(items, 'Created by', xmlText(meta, 'initial-creator'), 'high');
  push(items, 'Last saved by', xmlText(meta, 'creator'), 'high');
  push(items, 'Title', xmlText(meta, 'title'), 'medium');
  push(items, 'Subject', xmlText(meta, 'subject'), 'medium');
  push(items, 'Created', xmlText(meta, 'creation-date'), 'medium');
  push(items, 'Modified', xmlText(meta, 'date'), 'medium');
  push(items, 'Editing time', xmlText(meta, 'editing-duration'), 'low');
  push(items, 'Made with', xmlText(meta, 'generator'), 'low');
  return items.length ? [{ title: 'Document properties', items }] : [];
}

const fmtDate = (v: unknown) => (v instanceof Date && !Number.isNaN(v.getTime()) ? v.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC') : typeof v === 'string' ? v : undefined);
const str = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Array.isArray(v) ? v.join(', ') : v instanceof Date ? fmtDate(v) : typeof v === 'object' ? undefined : String(v).trim() || undefined);

/** exifr merged output (with latitude/longitude from exifr.gps) to findings. */
export function imageReport(m: Record<string, unknown> | null): Group[] {
  if (!m) return [];
  const groups: Group[] = [];
  const loc: Item[] = [];
  if (typeof m.latitude === 'number' && typeof m.longitude === 'number') {
    loc.push({ label: 'GPS position', value: `${m.latitude.toFixed(6)}, ${m.longitude.toFixed(6)}`, risk: 'high' });
  }
  push(loc, 'Altitude', typeof m.GPSAltitude === 'number' ? `${Math.round(m.GPSAltitude)} m` : undefined, 'medium');
  push(loc, 'City', str(m.City) || str(m.city), 'high');
  push(loc, 'Region', str(m.State) || str(m['Province-State']), 'high');
  push(loc, 'Country', str(m.Country) || str(m['Country-PrimaryLocationName']), 'medium');
  push(loc, 'Location', str(m.Location) || str(m['Sub-location']), 'high');
  if (loc.length) groups.push({ title: 'Location', items: loc });
  const ppl: Item[] = [];
  push(ppl, 'Artist', str(m.Artist), 'high');
  push(ppl, 'Creator', str(m.creator) || str(m.Creator) || str(m['By-line']), 'high');
  push(ppl, 'Camera owner', str(m.OwnerName) || str(m.CameraOwnerName), 'high');
  push(ppl, 'Copyright', str(m.Copyright) || str(m.rights), 'medium');
  push(ppl, 'Description', str(m.ImageDescription) || str(m.description) || str(m['Caption-Abstract']), 'medium');
  push(ppl, 'Comment', str(m.UserComment) || str(m.XPComment), 'medium');
  if (ppl.length) groups.push({ title: 'People and text', items: ppl });
  const dev: Item[] = [];
  push(dev, 'Camera', [str(m.Make), str(m.Model)].filter(Boolean).join(' ') || undefined, 'medium');
  push(dev, 'Lens', str(m.LensModel), 'low');
  push(dev, 'Camera serial number', str(m.BodySerialNumber) || str(m.SerialNumber) || str(m.InternalSerialNumber), 'high');
  push(dev, 'Lens serial number', str(m.LensSerialNumber), 'high');
  push(dev, 'Software', str(m.Software) || str(m.CreatorTool), 'low');
  push(dev, 'Taken', fmtDate(m.DateTimeOriginal) || fmtDate(m.CreateDate), 'medium');
  push(dev, 'Modified', fmtDate(m.ModifyDate), 'low');
  if (dev.length) groups.push({ title: 'Camera and time', items: dev });
  return groups;
}

export interface PdfInfo { encrypted: boolean; title?: string; author?: string; subject?: string; keywords?: string; creator?: string; producer?: string; created?: Date; modified?: Date; xmp: boolean; xmpCreator?: string; xmpTool?: string }

export function pdfReport(p: PdfInfo): Group[] {
  const ppl: Item[] = [];
  push(ppl, 'Author', p.author, 'high');
  push(ppl, 'Author (XMP)', p.xmpCreator && p.xmpCreator !== p.author ? p.xmpCreator : undefined, 'high');
  const doc: Item[] = [];
  push(doc, 'Title', p.title, 'medium');
  push(doc, 'Subject', p.subject, 'medium');
  push(doc, 'Keywords', p.keywords, 'medium');
  push(doc, 'Created with', p.creator || p.xmpTool, 'low');
  push(doc, 'PDF made by', p.producer, 'low');
  push(doc, 'Created', fmtDate(p.created), 'medium');
  push(doc, 'Modified', fmtDate(p.modified), 'medium');
  push(doc, 'XMP metadata block', p.xmp ? 'present' : undefined, 'low');
  return [...(ppl.length ? [{ title: 'People', items: ppl }] : []), ...(doc.length ? [{ title: 'Document properties', items: doc }] : [])];
}

/** mediabunny MetadataTags to findings. Raw tags are listed when they hold short text. */
export function mediaReport(t: Record<string, unknown> | null): Group[] {
  if (!t) return [];
  const items: Item[] = [];
  push(items, 'Title', str(t.title), 'medium');
  push(items, 'Artist', str(t.artist), 'medium');
  push(items, 'Album', str(t.album), 'low');
  push(items, 'Album artist', str(t.albumArtist), 'low');
  push(items, 'Genre', str(t.genre), 'low');
  push(items, 'Date', fmtDate(t.date), 'low');
  push(items, 'Comment', str(t.comment), 'medium');
  push(items, 'Description', str(t.description), 'medium');
  push(items, 'File created', fmtDate(t.creationTime), 'medium');
  const imgs = Array.isArray(t.images) ? t.images.length : 0;
  push(items, 'Embedded pictures', imgs ? String(imgs) : undefined, 'low');
  const groups: Group[] = items.length ? [{ title: 'Tags', items }] : [];
  const raw = t.raw as Record<string, unknown> | undefined;
  if (raw) {
    const r: Item[] = [];
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v !== 'string' || !v.trim() || v.length > 300) continue;
      const loc = /xyz|location|gps/i.test(k);
      const enc = /^(TSSE|TENC|encoder|ENCODER|©too|encoded.?by)$/i.test(k);
      r.push({ label: k, value: v.trim(), risk: loc ? 'high' : enc ? 'low' : 'medium' });
    }
    if (r.length) groups.push({ title: 'All text tags', items: r.slice(0, 60) });
  }
  return groups;
}

export function cleanerFor(kind: Kind, format: string): Report['cleaner'] {
  if (kind === 'image' && /JPEG|PNG|WebP|HEIC/.test(format)) return { slug: 'remove-exif', label: 'Remove photo metadata' };
  if (kind === 'pdf') return { slug: 'pdf-metadata', label: 'Edit or strip PDF metadata' };
  return undefined;
}

export const riskCount = (groups: Group[]) => groups.reduce((n, g) => n + g.items.filter((i) => i.risk === 'high').length, 0);
