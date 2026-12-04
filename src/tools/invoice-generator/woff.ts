/**
 * WOFF 1.0 to plain TrueType/OpenType (SFNT). WOFF tables are just zlib-compressed copies of the SFNT tables,
 * so this rebuilds the SFNT header and directory and inflates each table. PDF viewers need the plain font,
 * not the web wrapper. Spec: https://www.w3.org/TR/WOFF/
 */
import { unzlibSync } from 'fflate';

export function woffToSfnt(woff: Uint8Array): Uint8Array {
  const dv = new DataView(woff.buffer, woff.byteOffset, woff.byteLength);
  if (dv.getUint32(0) !== 0x774f4646) throw new Error('Not a WOFF font.');
  const flavor = dv.getUint32(4);
  const numTables = dv.getUint16(12);
  const tables: { tag: number; checksum: number; data: Uint8Array }[] = [];
  for (let i = 0; i < numTables; i++) {
    const o = 44 + i * 20;
    const tag = dv.getUint32(o);
    const offset = dv.getUint32(o + 4);
    const compLength = dv.getUint32(o + 8);
    const origLength = dv.getUint32(o + 12);
    const checksum = dv.getUint32(o + 16);
    const raw = woff.subarray(offset, offset + compLength);
    const data = compLength < origLength ? unzlibSync(raw) : raw.slice();
    if (data.length !== origLength) throw new Error('Damaged WOFF table.');
    tables.push({ tag, checksum, data });
  }
  let pow = 1; let log = 0;
  while (pow * 2 <= numTables) { pow *= 2; log++; }
  const headerLen = 12 + numTables * 16;
  let total = headerLen;
  for (const t of tables) total += (t.data.length + 3) & ~3;
  const out = new Uint8Array(total);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, flavor);
  ov.setUint16(4, numTables);
  ov.setUint16(6, pow * 16);
  ov.setUint16(8, log);
  ov.setUint16(10, numTables * 16 - pow * 16);
  let off = headerLen;
  tables.forEach((t, i) => {
    const d = 12 + i * 16;
    ov.setUint32(d, t.tag);
    ov.setUint32(d + 4, t.checksum);
    ov.setUint32(d + 8, off);
    ov.setUint32(d + 12, t.data.length);
    out.set(t.data, off);
    off += (t.data.length + 3) & ~3;
  });
  return out;
}
