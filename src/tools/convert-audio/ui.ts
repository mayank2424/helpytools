import type { ToolContext } from '../../kit/types';
import { field, select, h } from '../../kit/dom';
import { formatBytes, formatClock } from '../../kit/format';
import { batchTool } from './batch';
import { FORMATS, formatRate, channelLabel, type OutFormat } from './logic';

const OUTS: OutFormat[] = ['mp3', 'm4a', 'ogg', 'wav', 'flac'];
const RATES = [48000, 44100, 32000, 22050, 16000];

/** PRESET keys: `to` (mp3, m4a, ogg, wav or flac; the starting format), `rate` (one of RATES in Hz; the starting sample rate). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const startFormat = OUTS.find((f) => f === ctx.preset.to) || 'mp3';
  const startRate = RATES.includes(Number(ctx.preset.rate)) ? String(ctx.preset.rate) : '0';
  const bitrate = select(['64', '96', '128', '160', '192', '256', '320'].map((v) => ({ value: v, label: `${v} kbps` })), '192');
  const rate = select([{ value: '0', label: 'Keep original' }, ...RATES.map((r) => ({ value: String(r), label: formatRate(r) }))], startRate);
  const chans = select([{ value: '0', label: 'Keep original' }, { value: '1', label: 'Mono' }, { value: '2', label: 'Stereo' }], '0');
  const bitField = field('Bitrate', bitrate, 'For MP3, M4A and OGG. Opus is capped at 256 kbps.');
  const tool = batchTool({
    ctx, root, dropLabel: 'Drop audio files here', action: 'Convert', statementTitle: 'Conversion statement',
    formats: OUTS, defaultFormat: startFormat,
    controls: [h('div', { class: 'grid-3' }, bitField, field('Sample rate', rate, 'Opus always plays at 48 kHz.'), field('Channels', chans))],
    job: (file, format) => ({
      kind: 'convert', source: { file },
      output: { format, bitrate: Math.min(format === 'ogg' ? 256000 : 320000, Number(bitrate.value) * 1000), sampleRate: Number(rate.value) || undefined, channels: Number(chans.value) || undefined },
    }),
    line: (r) => ({ label: r.out.name, value: `${formatBytes(r.file.size)} to ${formatBytes(r.out.size)}` }),
    extraLines: (rs) => {
      const r = rs[0];
      const fmt = FORMATS[r.format as OutFormat];
      return [
        { label: 'Format', value: `${fmt.label}${fmt.lossy && r.res.bitrate ? `, ${Math.round(r.res.bitrate / 1000)} kbps` : ''}` },
        { label: 'Audio', value: `${formatRate(r.res.sampleRate)}, ${channelLabel(r.res.channels)}` },
        { label: 'Length', value: formatClock(r.res.duration, true) },
      ];
    },
  });
  const sync = () => { const v = tool.picker?.value; bitField.hidden = v === 'wav' || v === 'flac'; };
  tool.picker?.select.addEventListener('change', sync);
  tool.picker?.ready.then(sync);
}
