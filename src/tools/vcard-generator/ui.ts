import type { ToolContext } from '../../kit/types';
import { h, field, input, textarea, button, copyButton, announce, debounce } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { buildVCard, contactProblems, emptyContact, vcfName, type Contact } from './logic';

const CSS = `
.ev-vcf-qr { display: flex; justify-content: center; padding: 16px; background: var(--card); border: 1px solid var(--rule); border-radius: var(--radius); }
.ev-vcf-qr canvas { width: 260px; max-width: 100%; height: auto; background: #fff; border-radius: 6px; }
.ev-vcf .out { max-height: 320px; }
.ev-vcf h2 { font-size: 18px; }
`;

const EXAMPLE: Contact = {
  ...emptyContact(), first: 'Ada', last: 'Lovelace', org: 'Analytical Engines Ltd', title: 'Lead mathematician',
  mobile: '+44 20 7946 0000', email: 'ada@example.com', website: 'example.com', city: 'London', country: 'United Kingdom',
};

const FIELDS: [keyof Contact, string, Record<string, string>?][] = [
  ['first', 'First name', { autocomplete: 'given-name' }], ['last', 'Last name', { autocomplete: 'family-name' }],
  ['org', 'Organisation', { autocomplete: 'organization' }], ['title', 'Job title', { autocomplete: 'organization-title' }],
  ['mobile', 'Mobile phone', { type: 'tel', autocomplete: 'tel' }], ['workPhone', 'Work phone', { type: 'tel' }],
  ['email', 'Email', { type: 'email', autocomplete: 'email' }], ['website', 'Website', { type: 'url', placeholder: 'example.com' }],
  ['street', 'Street address', { autocomplete: 'street-address' }], ['city', 'City', { autocomplete: 'address-level2' }],
  ['region', 'State or region', { autocomplete: 'address-level1' }], ['postcode', 'Postcode', { autocomplete: 'postal-code' }],
  ['country', 'Country', { autocomplete: 'country-name' }], ['birthday', 'Birthday', { type: 'date' }],
];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let c: Contact = { ...EXAMPLE };
  const els = new Map<keyof Contact, HTMLInputElement | HTMLTextAreaElement>();
  const note = textarea({ rows: 3, style: 'min-height:90px;font-family:var(--sans);font-size:15px' });
  const out = h('pre', { class: 'out', 'data-vcard': '', style: 'margin:0' });
  const canvas = h('canvas', { width: 520, height: 520, role: 'img', 'aria-label': 'Contact QR code' }) as HTMLCanvasElement;
  const qrNote = h('p', { class: 'notice', hidden: true, role: 'status' });
  const problemsEl = h('p', { class: 'notice', hidden: true, role: 'status' });
  let text = '';
  let qrOk = false;

  const inputs = FIELDS.map(([k, label, attrs]) => {
    const el = input({ ...(attrs || {}) });
    els.set(k, el);
    return field(label, el);
  });
  els.set('note', note);
  const fill = () => els.forEach((el, k) => { el.value = c[k]; });

  async function update() {
    els.forEach((el, k) => { c[k] = el.value; });
    const problems = contactProblems(c);
    problemsEl.hidden = !problems.length;
    problemsEl.textContent = problems.join(' ');
    text = buildVCard(c);
    out.textContent = text.replace(/\r\n/g, '\n');
    canvas.setAttribute('aria-label', `QR code with the contact card for ${c.first || c.last ? `${c.first} ${c.last}`.trim() : c.org || 'this contact'}`);
    try {
      const QR = await import('qrcode');
      await QR.toCanvas(canvas, text, { errorCorrectionLevel: 'M', margin: 2, width: 520 });
      qrOk = true; qrNote.hidden = true; canvas.hidden = false;
    } catch {
      qrOk = false; canvas.hidden = true; qrNote.hidden = false;
      qrNote.textContent = 'Too much text for one QR code. Shorten the note or address, or share the .vcf file instead.';
    }
  }
  const later = debounce(() => { update(); announce('Contact card updated.'); }, 150);
  els.forEach((el) => el.addEventListener('input', later));

  const dlVcf = button('Download .vcf', () => {
    const problems = contactProblems(c);
    if (problems.length) { ctx.error(problems[0]); return; }
    ctx.error(null);
    downloadFile(new File([text], vcfName(c), { type: 'text/vcard' }));
    announce(`Saved ${vcfName(c)}.`);
  });
  const dlQr = button('Download QR PNG', () => {
    if (!qrOk) { ctx.error('There is too much text for a QR code. Shorten the note or address first.'); return; }
    canvas.toBlob((b) => { if (b) downloadFile(new File([b], vcfName(c).replace(/\.vcf$/, '-qr.png'), { type: 'image/png' })); }, 'image/png');
  }, 'ghost');
  const example = button('Fill with an example', () => { c = { ...EXAMPLE }; fill(); update(); announce('Example contact filled in.'); }, 'ghost', { class: 'btn--sm' });
  const clear = button('Clear all', () => { c = emptyContact(); fill(); update(); }, 'ghost', { class: 'btn--sm' });

  root.append(h('style', null, CSS), h('div', { class: 'ev-vcf split' },
    h('div', { class: 'panel stack' }, h('div', { class: 'row' }, example, clear), h('div', { class: 'grid-2', style: 'gap:12px' }, inputs), field('Note', note), problemsEl),
    h('div', { class: 'stack' },
      h('h2', null, 'QR code'), h('div', { class: 'ev-vcf-qr' }, canvas, qrNote),
      h('div', { class: 'row' }, dlVcf, dlQr),
      h('div', { class: 'row', style: 'justify-content:space-between' }, h('h2', null, 'Card text (vCard 3.0)'), copyButton(() => text)), out)));
  fill();
  update();
}
