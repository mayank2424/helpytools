import type { ToolContext } from '../../kit/types';
import { h, field, input, select, checkbox, button, copyButton, announce, debounce } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { wifiString, wifiWarnings, SECURITY_LABEL, type Security, type WifiInput } from './logic';

const CSS = `
.ev-wifi-card { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 24px 20px; background: var(--card); border: 1.5px solid var(--ink); border-radius: var(--radius); box-shadow: 0 3px 0 var(--ink); text-align: center; }
.ev-wifi-card canvas { width: 240px; max-width: 100%; height: auto; background: #fff; border-radius: 6px; }
.ev-wifi-eyebrow { font: 500 12px/1 var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); }
.ev-wifi-ssid { font: 700 24px/1.2 var(--sans); letter-spacing: -0.02em; word-break: break-word; }
.ev-wifi-pass { font: 500 16px/1.4 var(--mono); word-break: break-all; }
.ev-wifi-hint { font-size: 13px; color: var(--muted); max-width: 30ch; }
@media print {
  body * { visibility: hidden !important; }
  .ev-wifi-card, .ev-wifi-card * { visibility: visible !important; }
  .ev-wifi-card { position: absolute; left: 0; top: 0; width: 100%; border: 2px solid #000; box-shadow: none; background: #fff; color: #000; }
  .ev-wifi-card canvas { width: 70mm; }
}
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const ssid = input({ value: 'HelpyTools Guest', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' });
  const security = select((['WPA', 'WEP', 'nopass'] as Security[]).map((v) => ({ value: v, label: SECURITY_LABEL[v] })), 'WPA');
  const password = input({ type: 'password', value: 'sunny-morning-42', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' });
  const show = checkbox('Show password while typing', false, (v) => { password.type = v ? 'text' : 'password'; });
  const hidden = checkbox('Hidden network (it does not broadcast its name)', false, () => update());
  const onCard = checkbox('Show the password on the printed card', true, () => update());
  const passField = field('Password', password);
  const warn = h('div', { class: 'notice', hidden: true, role: 'status' });
  const canvas = h('canvas', { width: 480, height: 480, role: 'img', 'aria-label': 'WiFi QR code' }) as HTMLCanvasElement;
  const cardSsid = h('p', { class: 'ev-wifi-ssid' });
  const cardPass = h('p', { class: 'ev-wifi-pass' });
  const payload = h('pre', { class: 'out', 'data-wifi-payload': '', style: 'margin:0' });
  const card = h('div', { class: 'ev-wifi-card' },
    h('p', { class: 'ev-wifi-eyebrow' }, 'WiFi'), cardSsid, canvas, cardPass,
    h('p', { class: 'ev-wifi-hint' }, 'Point your phone camera at the code to join.'));
  let current: WifiInput | null = null;
  let text = '';

  const read = (): WifiInput => ({ ssid: ssid.value, password: password.value, security: security.value as Security, hidden: hidden.input.checked });

  async function update() {
    const w = read();
    passField.hidden = w.security === 'nopass';
    const problems = wifiWarnings(w);
    warn.hidden = !problems.length;
    warn.textContent = problems.join(' ');
    text = wifiString(w);
    current = w;
    payload.textContent = text;
    cardSsid.textContent = w.ssid || 'Network name';
    cardPass.textContent = w.security === 'nopass' ? 'No password needed' : onCard.input.checked ? `Password: ${w.password}` : 'Ask for the password';
    canvas.setAttribute('aria-label', `QR code that joins the WiFi network ${w.ssid || '(no name yet)'}`);
    try {
      const QR = await import('qrcode');
      await QR.toCanvas(canvas, text, { errorCorrectionLevel: 'M', margin: 2, width: 480, color: { dark: '#000000', light: '#ffffff' } });
      ctx.error(null);
    } catch {
      ctx.error('This network name and password are too long to fit in a QR code.');
    }
  }
  const later = debounce(() => { update(); announce('QR code updated.'); }, 150);
  [ssid, password].forEach((el) => el.addEventListener('input', later));
  security.addEventListener('change', () => update());

  async function pngCard(): Promise<Blob> {
    const w = current || read();
    const W = 1000; const H = 1360;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#1B1A17'; g.lineWidth = 6; g.strokeRect(30, 30, W - 60, H - 60);
    g.fillStyle = '#5C574C'; g.textAlign = 'center';
    g.font = '500 30px "Plex Mono", ui-monospace, monospace';
    g.fillText('W I F I', W / 2, 120);
    g.fillStyle = '#1B1A17';
    let size = 64;
    g.font = `700 ${size}px "Plex Sans", system-ui, sans-serif`;
    while (g.measureText(w.ssid).width > W - 160 && size > 28) { size -= 2; g.font = `700 ${size}px "Plex Sans", system-ui, sans-serif`; }
    g.fillText(w.ssid, W / 2, 210);
    const qr = document.createElement('canvas');
    const QR = await import('qrcode');
    await QR.toCanvas(qr, text, { errorCorrectionLevel: 'M', margin: 1, width: 720 });
    g.drawImage(qr, (W - 720) / 2, 270, 720, 720);
    g.font = '500 40px "Plex Mono", ui-monospace, monospace';
    const pw = w.security === 'nopass' ? 'No password needed' : onCard.input.checked ? w.password : 'Ask for the password';
    let ps = 40;
    while (g.measureText(pw).width > W - 160 && ps > 20) { ps -= 2; g.font = `500 ${ps}px "Plex Mono", ui-monospace, monospace`; }
    g.fillText(pw, W / 2, 1090);
    g.fillStyle = '#5C574C';
    g.font = '400 32px "Plex Sans", system-ui, sans-serif';
    g.fillText('Point your phone camera at the code to join.', W / 2, 1190);
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('PNG failed'))), 'image/png'));
  }

  const safe = () => (current?.ssid || 'wifi').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '') || 'wifi';
  const dl = button('Download PNG', async () => {
    if (!current?.ssid) { ctx.error('Enter the network name first.'); return; }
    try { downloadFile(new File([await pngCard()], `wifi-${safe()}.png`, { type: 'image/png' })); announce('WiFi card saved as PNG.'); } catch { ctx.error('The PNG could not be made in this browser.'); }
  });
  const print = button('Print card', () => window.print(), 'ghost');

  root.append(h('style', null, CSS), h('div', { class: 'split' },
    h('div', { class: 'panel stack' },
      field('Network name (SSID)', ssid, 'Exactly as it appears in your phone\'s WiFi list, including capitals.'),
      field('Security', security), passField, show, hidden, onCard, warn),
    h('div', { class: 'stack' }, card,
      h('div', { class: 'row' }, dl, print),
      h('div', { class: 'stack', style: 'gap:6px' }, h('div', { class: 'row', style: 'justify-content:space-between' }, h('span', { class: 'label' }, 'Text inside the QR code'), copyButton(() => text)), payload))));
  update();
}
