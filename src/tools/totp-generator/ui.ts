import type { ToolContext } from '../../kit/types';
import { h, input, field, select, checkbox, announce, copyButton } from '../../kit/dom';
import { css, fileButton } from '../json-formatter/devkit';
import { base32Decode, parseOtpauth, totp, secondsLeft, type Algo } from './logic';

const CSS = `
.totp-code { font: 700 clamp(36px, 9vw, 56px)/1.1 var(--mono); letter-spacing: 0.08em; margin: 0; overflow-wrap: anywhere; }
.totp-bar { height: 6px; border-radius: 999px; background: var(--rule); overflow: hidden; max-width: 360px; }
.totp-bar span { display: block; height: 100%; background: var(--amber); transition: width 0.25s linear; }
.totp-next { font: 500 15px/1.4 var(--mono); color: var(--muted); margin: 0; }
.totp-who { font: 600 15px/1.4 var(--sans); margin: 0; overflow-wrap: anywhere; }
`;

type Reply = { id: number; ok: true; result: { found: { text: string }[] } } | { id: number; ok: false; message: string };

export function mount(root: HTMLElement, ctx: ToolContext) {
  const secretIn = input({ type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', placeholder: 'JBSWY3DPEHPK3PXP or otpauth://totp/...' });
  const show = checkbox('Show secret', false, (v) => { secretIn.type = v ? 'text' : 'password'; });
  const algoSel = select([{ value: 'SHA-1', label: 'SHA-1 (most services)' }, { value: 'SHA-256', label: 'SHA-256' }, { value: 'SHA-512', label: 'SHA-512' }], 'SHA-1', () => refresh());
  const digitsSel = select([{ value: '6', label: '6 digits' }, { value: '8', label: '8 digits' }], '6', () => refresh());
  const periodSel = select([{ value: '30', label: '30 seconds' }, { value: '60', label: '60 seconds' }], '30', () => refresh());
  const who = h('p', { class: 'totp-who' });
  const code = h('p', { class: 'totp-code', id: 'totp-code', 'aria-label': 'Current code' });
  const fill = h('span');
  const bar = h('div', { class: 'totp-bar', role: 'progressbar', 'aria-label': 'Time left for this code', 'aria-valuemin': '0' }, fill);
  const left = h('p', { class: 'muted', id: 'totp-left' });
  const next = h('p', { class: 'totp-next', id: 'totp-next' });
  const copy = copyButton(() => code.textContent?.replace(/\s/g, '') || '', 'Copy code');
  copy.classList.remove('btn--sm', 'btn--ghost');
  const panel = h('div', { class: 'panel stack', hidden: true }, who, code, bar, left, next, h('div', { class: 'row' }, copy));
  const status = h('p', { class: 'muted', role: 'status' });
  let secret: Uint8Array | null = null;
  let lastCounter = -1;
  let announced = false;

  const setSelect = (s: HTMLSelectElement, v: string) => {
    if (![...s.options].some((o) => o.value === v)) s.append(h('option', { value: v }, v === '7' ? '7 digits' : `${v} seconds`));
    s.value = v;
  };

  function parse() {
    const raw = secretIn.value.trim();
    secret = null; who.textContent = '';
    if (!raw) { ctx.error(null); panel.hidden = true; return; }
    try {
      if (/^otpauth:/i.test(raw)) {
        const r = parseOtpauth(raw);
        secret = r.secret;
        // Missing parameters take the Key Uri Format defaults: SHA1, 6 digits, 30 seconds.
        algoSel.value = r.algo || 'SHA-1';
        setSelect(digitsSel, String(r.digits || 6));
        setSelect(periodSel, String(r.period || 30));
        who.textContent = [r.issuer, r.account].filter(Boolean).join(': ');
      } else secret = base32Decode(raw);
      ctx.error(null);
    } catch (e) {
      ctx.error(e instanceof Error ? e.message : String(e));
      panel.hidden = true; return;
    }
    lastCounter = -1; announced = false;
    refresh();
  }

  async function refresh() {
    if (!secret) return;
    const now = Date.now() / 1000;
    const period = Number(periodSel.value), digits = Number(digitsSel.value) as 6 | 7 | 8, algo = algoSel.value as Algo;
    const cfg = { secret, period, digits, algo };
    const counter = Math.floor(now / period);
    const s = secondsLeft(now, period);
    fill.style.width = `${(s / period) * 100}%`;
    bar.setAttribute('aria-valuemax', String(period)); bar.setAttribute('aria-valuenow', String(s));
    left.textContent = `${s} ${s === 1 ? 'second' : 'seconds'} left`;
    const key = counter * 1000 + period + digits + algo.length;
    if (key === lastCounter) return;
    lastCounter = key;
    const [c, n] = await Promise.all([totp(cfg, now), totp(cfg, now + period)]);
    const group = (x: string) => (x.length === 6 ? `${x.slice(0, 3)} ${x.slice(3)}` : x.length === 8 ? `${x.slice(0, 4)} ${x.slice(4)}` : x);
    code.textContent = group(c);
    next.textContent = `Next: ${group(n)}`;
    panel.hidden = false;
    if (!announced) { announced = true; announce(`Code ${c.split('').join(' ')}`); }
  }

  async function readQr(f: File) {
    ctx.error(null); status.textContent = `Reading ${f.name}`;
    const w = new Worker(new URL('../qr-code-reader/worker.ts', import.meta.url), { type: 'module' });
    try {
      const r = await new Promise<Reply>((resolve) => {
        w.onmessage = (ev: MessageEvent<Reply>) => resolve(ev.data);
        w.onerror = () => resolve({ id: 1, ok: false, message: 'The reader stopped unexpectedly.' });
        w.postMessage({ id: 1, file: f });
      });
      status.textContent = '';
      if (!r.ok) { ctx.error(r.message === 'NOT_IMAGE' ? `${f.name} could not be opened as an image. Choose a PNG, JPEG or WebP screenshot of the QR code.` : `The QR reader failed: ${r.message}.`); return; }
      const hit = r.result.found.find((x) => /^otpauth:\/\//i.test(x.text));
      if (!hit) { ctx.error(r.result.found.length ? 'The QR code in this image is not a 2FA setup code (it does not hold an otpauth:// link).' : `No QR code found in ${f.name}. Use a sharp screenshot with the whole code in view.`); return; }
      secretIn.value = hit.text;
      status.textContent = 'Read the setup link from the QR code.';
      parse();
    } finally { w.terminate(); }
  }

  secretIn.addEventListener('input', parse);
  const timer = setInterval(refresh, 250);

  root.append(css('totp-generator', CSS),
    h('p', { class: 'notice' }, 'Anyone with this secret can make your codes. Do not paste it on a shared or public computer. It stays on this page and is never sent anywhere.'),
    h('div', { class: 'field' }, h('div', { class: 'dv-head' }, h('label', { for: secretIn.id || (secretIn.id = 'totp-secret') }, 'Secret key or otpauth:// link'),
      fileButton('Open QR image', ['image/*'], (f) => readQr(f))), secretIn),
    show,
    h('div', { class: 'grid-3' }, field('Algorithm', algoSel), field('Digits', digitsSel), field('Period', periodSel)),
    status, panel);
  if (ctx.initialFiles[0]) readQr(ctx.initialFiles[0]);
  return () => clearInterval(timer);
}
