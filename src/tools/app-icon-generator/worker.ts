/// <reference lib="webworker" />
import { expose } from '../../kit/worker-side';
import { resizePixels, encodePng, type Pixels } from '../convert-image/codec';
import { IOS_ALL, IOS_SINGLE, iosContents, iosFile, px, MAC_ICONSET, macContents, ICNS_TYPES, argbPayload, encodeIcns, ANDROID } from './logic';

export interface In { ios: Pixels | null; mac: Pixels | null; android: Pixels | null; androidRound: Pixels | null; iosSet: 'all' | 'single' }
export interface Out { files: { name: string; bytes: Uint8Array | string }[] }

expose<In, Out>(async (input, progress) => {
  const files: Out['files'] = [];
  const memo = new Map<string, Promise<Pixels>>();
  const sized = (src: Pixels, key: string, n: number) => {
    const k = `${key}${n}`;
    if (!memo.has(k)) memo.set(k, resizePixels(src, n, n, 'lanczos3'));
    return memo.get(k)!;
  };
  const pngCache = new Map<string, Uint8Array>();
  const png = async (src: Pixels, key: string, n: number) => {
    const k = `${key}${n}`;
    if (!pngCache.has(k)) pngCache.set(k, await encodePng(await sized(src, key, n), true));
    return pngCache.get(k)!;
  };
  const jobs: (() => Promise<void>)[] = [];
  if (input.ios) {
    const list = input.iosSet === 'all' ? IOS_ALL : IOS_SINGLE;
    for (const i of list) jobs.push(async () => { files.push({ name: `ios/AppIcon.appiconset/${iosFile(i)}`, bytes: await png(input.ios!, 'ios', px(i)) }); });
    jobs.push(async () => { files.push({ name: 'ios/AppIcon.appiconset/Contents.json', bytes: iosContents(list) }); });
  }
  if (input.mac) {
    for (const m of MAC_ICONSET) jobs.push(async () => { files.push({ name: `macos/AppIcon.iconset/${m.name}`, bytes: await png(input.mac!, 'mac', m.px) }); });
    jobs.push(async () => { files.push({ name: 'macos/AppIcon.appiconset/Contents.json', bytes: macContents() }); });
    jobs.push(async () => {
      const entries = [];
      for (const t of ICNS_TYPES) {
        if (t.argb) { const p = await sized(input.mac!, 'mac', t.px); entries.push({ type: t.type, data: argbPayload(p.data, t.px, t.px) }); }
        else entries.push({ type: t.type, data: await png(input.mac!, 'mac', t.px) });
      }
      files.push({ name: 'macos/AppIcon.icns', bytes: encodeIcns(entries) });
    });
    for (const m of MAC_ICONSET) jobs.push(async () => { files.push({ name: `macos/AppIcon.appiconset/${m.name}`, bytes: await png(input.mac!, 'mac', m.px) }); });
  }
  if (input.android) {
    for (const a of ANDROID) {
      jobs.push(async () => { files.push({ name: `android/${a.dir}/ic_launcher.png`, bytes: await png(input.android!, 'and', a.px) }); });
      jobs.push(async () => { files.push({ name: `android/${a.dir}/ic_launcher_round.png`, bytes: await png(input.androidRound!, 'round', a.px) }); });
    }
    jobs.push(async () => { files.push({ name: 'android/play-store-512.png', bytes: await png(input.android!, 'and', 512) }); });
  }
  for (let i = 0; i < jobs.length; i++) { progress(i / jobs.length, 'Making icons'); await jobs[i](); }
  return { files };
});
