import type { ToolContext } from '../../kit/types';
import { h, field, select, textarea, copyButton, debounce, announce } from '../../kit/dom';
import { RATES, sumLines, formatTimecode, realSeconds } from './logic';

const css = `
.vd-tc { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
.vd-tc textarea { min-height: 260px; font: 16px/1.7 var(--mono); }
.vd-tc__total { font: 700 clamp(30px, 5vw, 48px)/1.1 var(--mono); letter-spacing: -0.02em; color: var(--accent-ink); overflow-wrap: anywhere; }
.vd-tc__facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; }
.vd-tc__facts div { padding: 12px; border-radius: 12px; background: var(--surface-2); }
.vd-tc__facts dt { font-size: 12.5px; color: var(--ink-2); }
.vd-tc__facts dd { margin: 2px 0 0; font: 600 17px/1.3 var(--mono); }
@media (max-width: 720px) { .vd-tc { grid-template-columns: minmax(0, 1fr); } }
`;
const clock = (s: number) => { const t = Math.abs(s); const hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = t % 60; return `${s < 0 ? '-' : ''}${hh ? `${hh} h ` : ''}${hh || mm ? `${mm} min ` : ''}${ss.toFixed(2)} s`; };

export function mount(root: HTMLElement, ctx: ToolContext) {
  const fps = select(RATES.map((r) => ({ value: String(r), label: `${r} fps` })), '24', () => render());
  const lines = textarea({ spellcheck: 'false', 'data-tc-lines': '', 'aria-label': 'Timecodes, one per line' });
  lines.value = '00:00:42:10\n00:01:15:00\n00:00:08:14';
  const total = h('p', { class: 'vd-tc__total', 'data-tc-total': '' });
  const fact = (label: string, attr: string) => { const dd = h('dd', { [attr]: '' }); return [h('div', null, h('dt', null, label), dd), dd] as const; };
  const [fBox, fEl] = fact('Frames', 'data-tc-frames');
  const [tBox, tEl] = fact('Running time', 'data-tc-time');
  const [cBox, cEl] = fact('Clips counted', 'data-tc-count');
  const [aBox, aEl] = fact('Average clip', 'data-tc-avg');
  let text = '';

  function render() {
    const rate = Number(fps.value);
    const r = sumLines(lines.value, rate);
    ctx.error(r.bad.length ? `Line ${r.bad.join(', ')} is not a timecode this frame rate allows. Use HH:MM:SS:FF, with frames below ${Math.round(rate)}.` : null);
    text = formatTimecode(r.frames, rate);
    total.textContent = text;
    fEl.textContent = r.frames.toLocaleString('en-US');
    tEl.textContent = clock(realSeconds(r.frames, rate));
    cEl.textContent = String(r.count);
    aEl.textContent = r.count ? formatTimecode(Math.round(r.frames / r.count), rate) : '00:00:00:00';
  }
  lines.addEventListener('input', debounce(() => { render(); announce(`Total ${text}`); }, 150));

  root.append(h('style', null, css), h('div', { class: 'vd-tc' },
    h('div', { class: 'panel stack' }, field('Frame rate', fps), field('Timecodes, one per line', lines, 'HH:MM:SS:FF. Start a line with a minus to subtract it.')),
    h('div', { class: 'panel stack', 'aria-live': 'polite' }, h('p', { class: 'muted', style: 'font-size:13px' }, 'Total'), total,
      h('dl', { class: 'vd-tc__facts' }, fBox, tBox, cBox, aBox), h('div', { class: 'row' }, copyButton(() => text, 'Copy total')))));
  render();
}
