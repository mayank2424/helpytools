/** What metadata a photo carries, in plain words, and stripping by format. Pure. */
import { sniff } from '../convert-image/formats';
import { stripJpeg, stripPng, stripWebp, stripHeif, type StripResult } from '../convert-image/metadata';

export interface Found { label: string; value: string; sensitive?: boolean }

const pad = (n: number) => String(n).padStart(2, '0');
/** EXIF dates have no time zone: show the camera's clock as written. */
export const localStamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const fmtNum = (n: number) => (Math.round(n * 1e5) / 1e5).toFixed(5);

/** Turn an exifr result into a short list, location first. */
export function describeFound(m: Record<string, unknown> | null | undefined): Found[] {
  if (!m) return [];
  const out: Found[] = [];
  const lat = m.latitude as number | undefined, lon = m.longitude as number | undefined;
  if (typeof lat === 'number' && typeof lon === 'number') out.push({ label: 'Location (GPS)', value: `${fmtNum(lat)}, ${fmtNum(lon)}`, sensitive: true });
  else if (m.GPSLatitude) out.push({ label: 'Location (GPS)', value: 'present', sensitive: true });
  const camera = [m.Make, m.Model].filter(Boolean).join(' ');
  if (camera) out.push({ label: 'Camera', value: camera });
  if (m.LensModel) out.push({ label: 'Lens', value: String(m.LensModel) });
  const date = m.DateTimeOriginal || m.CreateDate || m.ModifyDate;
  if (date) out.push({ label: 'Date taken', value: date instanceof Date ? localStamp(date) : String(date) });
  if (m.SerialNumber || m.BodySerialNumber) out.push({ label: 'Serial number', value: String(m.SerialNumber || m.BodySerialNumber), sensitive: true });
  if (m.Artist || m.Copyright) out.push({ label: 'Author', value: String(m.Artist || m.Copyright) });
  if (m.Software) out.push({ label: 'Software', value: String(m.Software) });
  const known = new Set(['latitude', 'longitude', 'Make', 'Model', 'LensModel', 'DateTimeOriginal', 'CreateDate', 'ModifyDate', 'SerialNumber', 'BodySerialNumber', 'Artist', 'Copyright', 'Software']);
  const rest = Object.keys(m).filter((k) => !known.has(k) && !k.startsWith('GPS')).length;
  if (rest) out.push({ label: 'Other fields', value: String(rest) });
  return out;
}

export const STRIPPABLE = ['jpeg', 'png', 'webp', 'heic', 'avif'] as const;

/** Strip by sniffed format. Throws a plain sentence for files it cannot handle. */
export function stripAny(bytes: Uint8Array, name: string, keepOrientation = true): StripResult & { format: string } {
  const f = sniff(bytes);
  if (!f || !(STRIPPABLE as readonly string[]).includes(f)) throw new Error(`${name} is not a JPG, PNG, WebP, HEIC or AVIF file, so its metadata cannot be removed here.`);
  try {
    if (f === 'jpeg') return { ...stripJpeg(bytes, keepOrientation), format: f };
    if (f === 'png') return { ...stripPng(bytes), format: f };
    if (f === 'webp') return { ...stripWebp(bytes), format: f };
    return { ...stripHeif(bytes), format: f };
  } catch {
    throw new Error(`${name} could not be read. It looks damaged.`);
  }
}
