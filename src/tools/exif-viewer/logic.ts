/** Formatting for photo metadata. Pure. */
import { localStamp } from '../remove-exif/logic';

/** 51.507333 -> 51° 30′ 26.4″ N */
export function toDms(deg: number, isLat: boolean): string {
  const hemi = isLat ? (deg >= 0 ? 'N' : 'S') : (deg >= 0 ? 'E' : 'W');
  let a = Math.abs(deg);
  let d = Math.floor(a);
  a = (a - d) * 60;
  let m = Math.floor(a);
  let s = Math.round((a - m) * 60 * 10) / 10;
  if (s >= 60) { s = 0; m++; }
  if (m >= 60) { m = 0; d++; }
  return `${d}° ${m}′ ${s.toFixed(1)}″ ${hemi}`;
}

/** 0.004 -> "1/250 s", 2 -> "2 s" */
export function exposure(t: number): string {
  if (!(t > 0)) return '';
  if (t >= 1) return `${Math.round(t * 10) / 10} s`;
  return `1/${Math.round(1 / t)} s`;
}

export interface Row { label: string; value: string }

const val = (v: unknown): string => {
  if (v instanceof Date) return localStamp(v);
  if (v instanceof Uint8Array || ArrayBuffer.isView(v)) return `${(v as Uint8Array).byteLength} bytes`;
  if (Array.isArray(v)) return v.map(val).join(', ');
  if (v && typeof v === 'object') return JSON.stringify(v);
  return String(v);
};
export const showValue = val;

/** The headline facts most people look for. */
export function summaryRows(m: Record<string, unknown>): Row[] {
  const r: Row[] = [];
  const add = (label: string, v: unknown) => { if (v !== undefined && v !== null && v !== '') r.push({ label, value: val(v) }); };
  add('Camera', [m.Make, m.Model].filter(Boolean).join(' ') || undefined);
  add('Lens', m.LensModel || m.LensMake);
  const settings = [
    typeof m.FNumber === 'number' ? `f/${m.FNumber}` : '',
    typeof m.ExposureTime === 'number' ? exposure(m.ExposureTime) : '',
    m.ISO ? `ISO ${m.ISO}` : '',
    typeof m.FocalLength === 'number' ? `${m.FocalLength} mm` : '',
  ].filter(Boolean).join(' · ');
  add('Settings', settings || undefined);
  add('Taken', m.DateTimeOriginal || m.CreateDate);
  add('Modified', m.ModifyDate);
  const w = m.ExifImageWidth || m.ImageWidth, hgt = m.ExifImageHeight || m.ImageHeight;
  if (w && hgt) add('Pixels', `${w} × ${hgt}`);
  add('Orientation', m.Orientation);
  add('Software', m.Software);
  add('Author', m.Artist);
  add('Copyright', m.Copyright);
  return r;
}

export interface Gps { lat: number; lon: number; alt?: number }

export function gpsOf(m: Record<string, unknown>): Gps | null {
  const lat = m.latitude as number, lon = m.longitude as number;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const alt = typeof m.GPSAltitude === 'number' ? (m.GPSAltitudeRef === 1 ? -m.GPSAltitude : m.GPSAltitude) as number : undefined;
  return { lat, lon, alt };
}
