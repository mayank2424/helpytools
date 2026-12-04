/// <reference lib="webworker" />
import { expose } from '../../kit/worker-side';
import { svgoConfig, parseErrorMessage, type SvgOptions } from './logic';

export interface In { files: { name: string; text: string }[]; options: SvgOptions }
export interface Out { name: string; ok: boolean; data?: string; error?: string }

expose<In, Out[]>(async ({ files, options }, progress) => {
  const { optimize } = await import('svgo/browser');
  const out: Out[] = [];
  files.forEach((f, i) => {
    progress(i / files.length, `Optimising ${f.name}`);
    if (!/<svg[\s>]/i.test(f.text)) { out.push({ name: f.name, ok: false, error: `${f.name} is not an SVG file.` }); return; }
    try { out.push({ name: f.name, ok: true, data: optimize(f.text, svgoConfig(options) as never).data }); }
    catch (e) { out.push({ name: f.name, ok: false, error: parseErrorMessage(f.name, e instanceof Error ? e.message : String(e)) }); }
  });
  return out;
});
