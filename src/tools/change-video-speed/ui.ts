import type { ToolContext } from '../../kit/types';
import { h, field, segmented, input } from '../../kit/dom';
import { batchTool, detectCaps, NO_WEBCODECS } from '../convert-video/common';
import { SPEEDS, clampSpeed } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let speed = 2;
  let sound: 'keep-pitch' | 'pitch' | 'drop' = 'keep-pitch';
  let ok = true;
  const custom = input({ type: 'number', min: '0.25', max: '4', step: '0.05', value: '2', inputmode: 'decimal', class: 'input vt-num' }) as HTMLInputElement;
  const seg = segmented('Speed', SPEEDS.filter((s) => s !== 1).map((s) => ({ value: String(s), label: `${s}x` })), '2', (v) => { speed = Number(v); custom.value = v; preview(); });
  custom.addEventListener('input', () => { speed = clampSpeed(Number(custom.value)); preview(); });
  const options = h('div', { class: 'panel vt-opts' },
    field('Speed', seg), field('Or type a speed (0.25 to 4)', custom),
    field('Sound', segmented('Sound', [{ value: 'keep-pitch', label: 'Keep pitch' }, { value: 'pitch', label: 'Change pitch' }, { value: 'drop', label: 'Remove sound' }], sound, (v) => (sound = v as typeof sound))));
  const tool = batchTool(root, ctx, {
    dropLabel: 'Drop videos', runLabel: 'Change speed', title: 'Speed statement', options, ready: () => ok,
    job: (file) => {
      const f = clampSpeed(speed);
      if (f === 1) throw new Error('Pick a speed other than 1x.');
      return { kind: 'convert', file, out: 'same', suffix: `-${String(f).replace('.', '_')}x`, video: { quality: 'high' }, speed: { factor: f, audio: sound, maxFps: 60 } };
    },
    note: () => `Speed ${clampSpeed(speed)}x, sound: ${sound === 'keep-pitch' ? 'pitch kept' : sound === 'pitch' ? 'pitch changed' : 'removed'}.`,
  });
  function preview() { const v = root.querySelector<HTMLVideoElement>('.vid-preview'); if (v) v.playbackRate = clampSpeed(speed); }
  root.querySelector('.vid-preview')?.addEventListener('loadedmetadata', preview);
  detectCaps().then((c) => { if (!c.webcodecs) { ok = false; ctx.error(NO_WEBCODECS); tool.refresh(); } });
}
