/** App icon sets for iOS, macOS and Android, and an .icns writer. Pure. */

export interface IosIcon { idiom: 'iphone' | 'ipad' | 'ios-marketing' | 'universal'; size: number; scale: number }

/** The classic full iOS AppIcon set (works in every Xcode version). */
export const IOS_ALL: IosIcon[] = [
  { idiom: 'iphone', size: 20, scale: 2 }, { idiom: 'iphone', size: 20, scale: 3 },
  { idiom: 'iphone', size: 29, scale: 2 }, { idiom: 'iphone', size: 29, scale: 3 },
  { idiom: 'iphone', size: 40, scale: 2 }, { idiom: 'iphone', size: 40, scale: 3 },
  { idiom: 'iphone', size: 60, scale: 2 }, { idiom: 'iphone', size: 60, scale: 3 },
  { idiom: 'ipad', size: 20, scale: 1 }, { idiom: 'ipad', size: 20, scale: 2 },
  { idiom: 'ipad', size: 29, scale: 1 }, { idiom: 'ipad', size: 29, scale: 2 },
  { idiom: 'ipad', size: 40, scale: 1 }, { idiom: 'ipad', size: 40, scale: 2 },
  { idiom: 'ipad', size: 76, scale: 1 }, { idiom: 'ipad', size: 76, scale: 2 },
  { idiom: 'ipad', size: 83.5, scale: 2 },
  { idiom: 'ios-marketing', size: 1024, scale: 1 },
];
/** Xcode 14 and later: one 1024 px image. */
export const IOS_SINGLE: IosIcon[] = [{ idiom: 'universal', size: 1024, scale: 1 }];

export const px = (i: { size: number; scale: number }) => Math.round(i.size * i.scale);
export const iosFile = (i: IosIcon) => `AppIcon-${i.size}x${i.size}@${i.scale}x.png`.replace('1024x1024@1x', '1024');

export function iosContents(list: IosIcon[]): string {
  const images = list.map((i) => {
    const base: Record<string, string> = { filename: iosFile(i), idiom: i.idiom, size: `${i.size}x${i.size}` };
    if (i.idiom === 'universal') base.platform = 'ios'; else base.scale = `${i.scale}x`;
    return base;
  });
  return `${JSON.stringify({ images, info: { author: 'xcode', version: 1 } }, null, 2)}\n`;
}

/** macOS .iconset names and their pixel sizes. */
export const MAC_ICONSET = [16, 32, 128, 256, 512].flatMap((s) => [{ name: `icon_${s}x${s}.png`, px: s }, { name: `icon_${s}x${s}@2x.png`, px: s * 2 }]);

export function macContents(): string {
  const images = [16, 32, 128, 256, 512].flatMap((s) => [1, 2].map((sc) => ({ filename: `icon_${s}x${s}${sc === 2 ? '@2x' : ''}.png`, idiom: 'mac', scale: `${sc}x`, size: `${s}x${s}` })));
  return `${JSON.stringify({ images, info: { author: 'xcode', version: 1 } }, null, 2)}\n`;
}

/** ICNS element types, as written by Apple's iconutil. ic04 and ic05 hold ARGB; the rest hold PNG. */
export const ICNS_TYPES: { type: string; px: number; argb?: boolean }[] = [
  { type: 'ic04', px: 16, argb: true }, { type: 'ic05', px: 32, argb: true }, { type: 'ic11', px: 32 }, { type: 'ic12', px: 64 },
  { type: 'ic07', px: 128 }, { type: 'ic13', px: 256 }, { type: 'ic08', px: 256 }, { type: 'ic14', px: 512 }, { type: 'ic09', px: 512 }, { type: 'ic10', px: 1024 },
];

/** ICNS run-length encoding of one channel. */
export function icnsRle(ch: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < ch.length) {
    let run = 1;
    while (i + run < ch.length && ch[i + run] === ch[i] && run < 130) run++;
    if (run >= 3) { out.push(0x80 + run - 3, ch[i]); i += run; continue; }
    const start = i;
    let lit = 0;
    while (i < ch.length && lit < 128) {
      if (i + 2 < ch.length && ch[i] === ch[i + 1] && ch[i] === ch[i + 2]) break;
      i++; lit++;
    }
    out.push(lit - 1, ...ch.subarray(start, start + lit));
  }
  return new Uint8Array(out);
}

/** "ARGB" element payload from RGBA pixels: each channel run-length encoded, alpha first. */
export function argbPayload(rgba: Uint8Array | Uint8ClampedArray, w: number, h: number): Uint8Array {
  const n = w * h;
  const parts = [3, 0, 1, 2].map((c) => { const ch = new Uint8Array(n); for (let i = 0; i < n; i++) ch[i] = rgba[i * 4 + c]; return icnsRle(ch); });
  const out = new Uint8Array(4 + parts.reduce((s, p) => s + p.length, 0));
  out.set([0x41, 0x52, 0x47, 0x42]);
  let o = 4; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export function encodeIcns(entries: { type: string; data: Uint8Array }[]): Uint8Array {
  const total = 8 + entries.reduce((s, e) => s + 8 + e.data.length, 0);
  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  out.set([0x69, 0x63, 0x6e, 0x73]); v.setUint32(4, total);
  let o = 8;
  for (const e of entries) {
    for (let i = 0; i < 4; i++) out[o + i] = e.type.charCodeAt(i);
    v.setUint32(o + 4, e.data.length + 8);
    out.set(e.data, o + 8);
    o += 8 + e.data.length;
  }
  return out;
}

export const ANDROID = [
  { dir: 'mipmap-mdpi', px: 48 }, { dir: 'mipmap-hdpi', px: 72 }, { dir: 'mipmap-xhdpi', px: 96 }, { dir: 'mipmap-xxhdpi', px: 144 }, { dir: 'mipmap-xxxhdpi', px: 192 },
];
