import type { ToolContext } from '../../kit/types';
import { h, field, input, select, textarea, button, debounce, announce } from '../../kit/dom';
import { downloadFile, copyImage } from '../../kit/download';
import { tokenize, prepare, THEMES } from './logic';

const css = `
.im-ci { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 16px; align-items: start; }
.im-ci textarea { min-height: 260px; font: 13.5px/1.55 var(--mono); white-space: pre; tab-size: 2; }
.im-ci__opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr)); gap: 12px; }
.im-ci__stage { padding: 12px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface-2); overflow: auto; text-align: center; }
.im-ci__stage canvas { max-width: 100%; height: auto; border-radius: 8px; }
@media (max-width: 900px) { .im-ci { grid-template-columns: minmax(0, 1fr); } }
`;
const SAMPLE = `// Greets everyone on the list\nfunction greet(names) {\n  return names.map((name) => \`Hello, \${name}!\`);\n}\n\nconst team = ["Asha", "Leo", "Mina"];\nconsole.log(greet(team)); // 3 greetings`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const code = textarea({ spellcheck: 'false', 'data-ci-code': '', 'aria-label': 'Code' });
  code.value = SAMPLE;
  const theme = select(THEMES.map((t) => ({ value: t.id, label: t.label })), 'night', () => draw());
  const pad = select([{ value: '32', label: 'Small' }, { value: '64', label: 'Medium' }, { value: '96', label: 'Large' }], '64', () => draw());
  const title = input({ type: 'text', value: 'greet.js', maxlength: '60', 'data-ci-title': '' });
  const canvas = h('canvas', { 'data-ci-canvas': '', role: 'img', 'aria-label': 'Preview of the code picture' }) as HTMLCanvasElement;

  function draw() {
    const t = THEMES.find((x) => x.id === theme.value) || THEMES[0];
    const lines = prepare(code.value);
    if (!lines.length) { ctx.error('Paste some code to make a picture.'); return; }
    ctx.error(null);
    const S = 2, FS = 15, LH = 24, P = Number(pad.value), IN = 22, BAR = 42;
    const g = canvas.getContext('2d')!;
    const font = `${FS}px ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`;
    g.font = font;
    const cw = g.measureText('M').width;
    const cols = Math.min(110, Math.max(28, ...lines.map((l) => l.length)));
    const w = Math.ceil(cols * cw + IN * 2), hgt = BAR + lines.length * LH + IN;
    canvas.width = (w + P * 2) * S; canvas.height = (hgt + P * 2) * S;
    canvas.style.width = `${w + P * 2}px`;
    g.scale(S, S);
    g.fillStyle = t.bg; g.fillRect(0, 0, w + P * 2, hgt + P * 2);
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 40; g.shadowOffsetY = 18;
    g.fillStyle = t.panel; g.beginPath(); g.roundRect(P, P, w, hgt, 12); g.fill();
    g.shadowColor = 'transparent';
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(P + 20 + i * 20, P + 21, 6, 0, Math.PI * 2); g.fill(); });
    g.textBaseline = 'middle';
    if (title.value.trim()) { g.font = `600 13px system-ui, sans-serif`; g.fillStyle = t.comment; g.textAlign = 'center'; g.fillText(title.value.trim(), P + w / 2, P + 21); g.textAlign = 'left'; }
    g.font = font;
    lines.forEach((line, i) => {
      let x = P + IN;
      const y = P + BAR + i * LH + LH / 2;
      for (const tok of tokenize(line.slice(0, 110))) { g.fillStyle = t[tok.kind]; g.fillText(tok.text, x, y); x += tok.text.length * cw; }
    });
  }
  const blob = () => new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture.'))), 'image/png'));
  const live = debounce(draw, 120);
  code.addEventListener('input', live); title.addEventListener('input', live);
  code.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); code.setRangeText('  ', code.selectionStart, code.selectionEnd, 'end'); live(); } });

  root.append(h('style', null, css), h('div', { class: 'im-ci' },
    h('div', { class: 'panel stack' }, code, h('div', { class: 'im-ci__opts' }, field('Theme', theme), field('Padding', pad), field('Window title', title))),
    h('div', { class: 'stack' }, h('div', { class: 'im-ci__stage' }, canvas),
      h('div', { class: 'row' },
        button('Download PNG', async () => { try { downloadFile(new File([await blob()], 'code.png', { type: 'image/png' })); } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); } }),
        button('Copy image', async () => { try { const ok = await copyImage(await blob()); announce(ok ? 'Image copied' : 'Copy is not supported in this browser. Use Download.'); if (!ok) ctx.error('Copying pictures is not supported in this browser. Use Download PNG.'); } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); } }, 'ghost')))));
  draw();
}
