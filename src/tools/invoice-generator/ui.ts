import type { ToolContext } from '../../kit/types';
import { h, field, button, input, textarea, select, segmented, progress, announce, debounce, objectUrlSlot } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { runJob, isAbort } from '../../kit/job';
import { formatBytes } from '../../kit/format';
import { CURRENCIES, currencyByCode, computeTotals, formatMoney, nextInvoiceNumber, invoiceFileName, type LineInput } from './logic';
import type { InvoiceData } from './pdf';

const KEY = 'helpytools:everyday:invoice-generator';

interface State {
  paper: 'A4' | 'Letter';
  fromName: string; fromDetails: string; toName: string; toDetails: string;
  number: string; issueDate: string; dueDate: string; currency: string;
  taxLabel: string; taxPct: string; discountType: 'percent' | 'amount'; discount: string;
  items: LineInput[]; notes: string; logo: string | null;
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

function guessCurrency(): string {
  const region = (navigator.language || '').split('-')[1]?.toUpperCase();
  const map: Record<string, string> = { IN: 'INR', GB: 'GBP', AU: 'AUD', CA: 'CAD', NZ: 'NZD', SG: 'SGD', JP: 'JPY', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', AE: 'AED', ZA: 'ZAR', CH: 'CHF' };
  return (region && map[region]) || 'USD';
}

function blank(): State {
  return {
    paper: /^en-(US|CA)$/.test(navigator.language) ? 'Letter' : 'A4',
    fromName: '', fromDetails: '', toName: '', toDetails: '',
    number: 'INV-0001', issueDate: iso(new Date()), dueDate: plusDays(14), currency: guessCurrency(),
    taxLabel: 'Tax', taxPct: '0', discountType: 'percent', discount: '0',
    items: [{ description: '', qty: '1', price: '' }], notes: '', logo: null,
  };
}

const EXAMPLE: Partial<State> = {
  fromName: 'Studio North Design', fromDetails: '12 Harbour Street\nLeeds LS1 4AB\nhello@studionorth.example',
  toName: 'Riverside Bakery Ltd', toDetails: 'Accounts team\n4 Mill Lane\nYork YO1 7HH',
  number: 'INV-0042', currency: 'GBP', taxLabel: 'VAT', taxPct: '20', discountType: 'percent', discount: '10',
  items: [
    { description: 'Brand identity design', qty: '1', price: '1200' },
    { description: 'Website design, 5 pages', qty: '5', price: '240' },
    { description: 'Revisions (hours)', qty: '2.5', price: '60' },
  ],
  notes: 'Payment within 14 days by bank transfer.\nSort code 00-00-00, account 00000000, reference INV-0042.\nThank you for your business.',
};

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw); if (s && typeof s === 'object') return { ...blank(), ...s, items: Array.isArray(s.items) && s.items.length ? s.items : blank().items }; }
  } catch { /* ignore */ }
  return blank();
}

function save(s: State) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {
    try { localStorage.setItem(KEY, JSON.stringify({ ...s, logo: null })); } catch { /* storage full or blocked */ }
  }
}

const CSS = `
.ev-inv .ev-inv-items { display: flex; flex-direction: column; gap: 12px; }
.ev-inv-item { display: grid; grid-template-columns: minmax(0, 1fr) 84px 128px 120px 44px; gap: 10px; align-items: end; padding-bottom: 12px; border-bottom: 1px solid var(--rule); }
.ev-inv-amt { min-height: 44px; display: flex; align-items: center; justify-content: flex-end; font: 500 15px/1 var(--mono); }
.ev-inv-x { width: 44px; height: 44px; border: 1px solid var(--rule-strong); border-radius: 8px; background: transparent; color: var(--muted); font-size: 20px; cursor: pointer; }
.ev-inv-x:hover { border-color: var(--ink); color: var(--ink); }
.ev-inv-logo { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.ev-inv-logo img { max-height: 56px; max-width: 160px; object-fit: contain; background: #fff; border: 1px solid var(--rule); border-radius: 6px; padding: 4px; }
.ev-inv-total { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px; }
.ev-inv-total .label { margin-bottom: 6px; }
.ev-inv h2 { font-size: 18px; }
.ev-inv .seg { align-self: flex-start; }
@media (max-width: 640px) {
  .ev-inv-item { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 44px; }
  .ev-inv-item > .field:first-child { grid-column: 1 / -1; }
  .ev-inv-amt { grid-column: 1 / 3; justify-content: flex-start; min-height: 0; }
  .ev-inv-x { grid-column: 3; grid-row: 2; }
}
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let s = load();
  const persist = debounce(() => save(s), 250);
  const logoUrl = objectUrlSlot();

  const bind = <K extends keyof State>(key: K, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => {
    el.value = String(s[key] ?? '');
    el.addEventListener('input', () => { (s[key] as unknown) = el.value; update(); });
    el.addEventListener('change', () => { (s[key] as unknown) = el.value; update(); });
    return el;
  };

  const fromName = input({ placeholder: 'Your name or business', autocomplete: 'organization' });
  const fromDetails = textarea({ rows: 4, placeholder: 'Address, email, phone, tax number', style: 'min-height:110px;font-family:var(--sans);font-size:15px' });
  const toName = input({ placeholder: 'Client name' });
  const toDetails = textarea({ rows: 3, placeholder: 'Client address or contact', style: 'min-height:96px;font-family:var(--sans);font-size:15px' });
  const number = input({ placeholder: 'INV-0001' });
  const issue = input({ type: 'date' });
  const due = input({ type: 'date' });
  const currency = select(CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} (${c.symbol.trim()})` })));
  const taxLabel = input({ placeholder: 'Tax, VAT, GST' });
  const taxPct = input({ inputmode: 'decimal', placeholder: '0' });
  const discountType = select([{ value: 'percent', label: 'Percent (%)' }, { value: 'amount', label: 'Fixed amount' }]);
  const discount = input({ inputmode: 'decimal', placeholder: '0' });
  const notes = textarea({ rows: 3, placeholder: 'Payment details, terms, a thank you', style: 'min-height:96px;font-family:var(--sans);font-size:15px' });
  const fields: [keyof State, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement][] = [
    ['fromName', fromName], ['fromDetails', fromDetails], ['toName', toName], ['toDetails', toDetails], ['number', number], ['issueDate', issue], ['dueDate', due],
    ['currency', currency], ['taxLabel', taxLabel], ['taxPct', taxPct], ['discountType', discountType], ['discount', discount], ['notes', notes],
  ];
  fields.forEach(([k, el]) => bind(k, el));
  let paper = segmented('Paper size', [{ value: 'A4', label: 'A4' }, { value: 'Letter', label: 'Letter' }], s.paper, (v) => { s.paper = v as State['paper']; update(); });

  // Logo
  const logoInput = h('input', { type: 'file', accept: 'image/png,image/jpeg', class: 'input', style: 'padding:8px' }) as HTMLInputElement;
  const logoPreview = h('div', { class: 'ev-inv-logo' });
  const paintLogo = () => {
    logoPreview.replaceChildren();
    if (!s.logo) return;
    logoPreview.append(h('img', { src: s.logo, alt: 'Your logo' }), button('Remove logo', () => { s.logo = null; logoUrl(null); paintLogo(); update(); }, 'ghost', { class: 'btn--sm' }));
  };
  logoInput.addEventListener('change', async () => {
    const f = logoInput.files?.[0]; logoInput.value = '';
    if (!f) return;
    const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpg) { ctx.error(`${f.name} is not a PNG or JPG image. The logo needs to be a PNG or JPG.`); return; }
    if (f.size > 2_000_000) { ctx.error(`${f.name} is ${formatBytes(f.size)}. Please use a logo under 2 MB.`); return; }
    ctx.error(null);
    s.logo = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
    paintLogo(); update();
  });

  // Line items
  const itemsEl = h('div', { class: 'ev-inv-items' });
  const paintItems = () => {
    itemsEl.replaceChildren(...s.items.map((it, i) => {
      const d = input({ value: it.description, placeholder: 'What you did' });
      const q = input({ value: it.qty, inputmode: 'decimal', placeholder: '1' });
      const p = input({ value: it.price, inputmode: 'decimal', placeholder: '0.00' });
      d.addEventListener('input', () => { it.description = d.value; update(); });
      q.addEventListener('input', () => { it.qty = q.value; update(); });
      p.addEventListener('input', () => { it.price = p.value; update(); });
      const amt = h('output', { class: 'ev-inv-amt', 'data-line-amount': String(i), 'aria-label': `Amount, line ${i + 1}` });
      const x = h('button', { type: 'button', class: 'ev-inv-x', 'aria-label': `Remove line ${i + 1}`, onclick: () => { s.items.splice(i, 1); if (!s.items.length) s.items.push({ description: '', qty: '1', price: '' }); paintItems(); update(); } }, '×');
      return h('div', { class: 'ev-inv-item' }, field(`Description, line ${i + 1}`, d), field('Qty', q), field('Unit price', p), amt, x);
    }));
  };
  const addLine = button('Add line', () => { s.items.push({ description: '', qty: '1', price: '' }); paintItems(); update(); (itemsEl.lastElementChild?.querySelector('input') as HTMLInputElement | null)?.focus(); }, 'ghost', { class: 'btn--sm' });

  // Totals
  const subEl = h('b'); const discEl = h('b'); const taxEl = h('b'); const taxName = h('span', null, 'Tax');
  const totalEl = h('div', { class: 'big-num', 'data-invoice-total': '' });
  const totalNote = h('p', { class: 'muted', style: 'font-size:14px' });
  const problemsEl = h('p', { class: 'notice', hidden: true });

  const prog = progress();
  const create = button('Create PDF', () => run());
  const nextBtn = button('Start the next invoice', () => {
    s = { ...s, number: nextInvoiceNumber(s.number), toName: '', toDetails: '', items: [{ description: '', qty: '1', price: '' }], issueDate: iso(new Date()), dueDate: plusDays(14) };
    refreshAll(); save(s); ctx.reset(); announce(`Ready for invoice ${s.number}. Your details are kept.`);
  }, 'ghost');
  const example = button('Fill with an example', () => { s = { ...s, ...EXAMPLE, items: EXAMPLE.items!.map((x) => ({ ...x })) }; refreshAll(); announce('Example invoice filled in.'); }, 'ghost');
  const clear = button('Clear saved details', () => {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    s = blank(); refreshAll(); ctx.reset(); announce('Saved details cleared from this browser.');
  }, 'ghost');

  function update() {
    const cur = currencyByCode(s.currency);
    const t = computeTotals({ items: s.items, decimals: cur.decimals, discountType: s.discountType, discount: s.discount, taxPct: s.taxPct });
    itemsEl.querySelectorAll<HTMLElement>('[data-line-amount]').forEach((el) => {
      const i = Number(el.dataset.lineAmount);
      const it = s.items[i];
      const one = computeTotals({ items: [it], decimals: cur.decimals, discountType: 'amount', discount: '0', taxPct: '0' });
      el.textContent = one.problems.length ? '' : formatMoney(one.subtotal, cur);
    });
    subEl.textContent = formatMoney(t.subtotal, cur);
    discEl.textContent = t.discount ? `-${formatMoney(t.discount, cur)}` : formatMoney(0, cur);
    taxEl.textContent = formatMoney(t.tax, cur);
    taxName.textContent = `${s.taxLabel.trim() || 'Tax'} ${s.taxPct.trim() || '0'}%`;
    totalEl.textContent = formatMoney(t.total, cur);
    totalNote.textContent = `${t.lines.length} ${t.lines.length === 1 ? 'line' : 'lines'} · ${cur.code}`;
    problemsEl.hidden = !t.problems.length;
    problemsEl.textContent = t.problems.join(' ');
    persist();
  }

  function refreshAll() {
    fields.forEach(([k, el]) => { el.value = String(s[k] ?? ''); });
    const fresh = segmented('Paper size', [{ value: 'A4', label: 'A4' }, { value: 'Letter', label: 'Letter' }], s.paper, (v) => { s.paper = v as State['paper']; update(); });
    paper.replaceWith(fresh); paper = fresh;
    paintLogo(); paintItems(); update();
  }

  async function run() {
    ctx.reset();
    const cur = currencyByCode(s.currency);
    const t = computeTotals({ items: s.items, decimals: cur.decimals, discountType: s.discountType, discount: s.discount, taxPct: s.taxPct });
    const missing = !s.fromName.trim() ? 'Add your name or business name first.'
      : !s.toName.trim() ? 'Add the client you are billing first.'
        : t.problems.length ? t.problems[0]
          : !t.lines.length ? 'Add at least one line item with a price.'
            : !s.number.trim() ? 'Give the invoice a number, like INV-0001.' : '';
    if (missing) { ctx.error(missing); return; }
    const t0 = performance.now();
    create.disabled = true; prog.busy('Building the PDF');
    try {
      let logo: InvoiceData['logo'] = null;
      if (s.logo) {
        const bytes = new Uint8Array(await (await fetch(s.logo)).arrayBuffer());
        logo = { bytes, type: s.logo.startsWith('data:image/png') ? 'png' : 'jpg' };
      }
      const data: InvoiceData = {
        paper: s.paper, fromName: s.fromName.trim(), fromDetails: s.fromDetails, toName: s.toName.trim(), toDetails: s.toDetails,
        number: s.number.trim(), issueDate: s.issueDate, dueDate: s.dueDate, currency: cur, taxLabel: s.taxLabel, taxPct: s.taxPct || '0',
        discountType: s.discountType, discount: s.discount || '0', items: s.items.map((x) => ({ ...x })), notes: s.notes, logo,
      };
      const pdf = await runJob<Uint8Array>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), data, {
        onProgress: (p, label) => prog.set(p, label), transfer: logo ? [logo.bytes.buffer as ArrayBuffer] : [],
      });
      const file = makeFile(pdf as BlobPart, invoiceFileName(s.number), 'application/pdf');
      const ms = Math.round(performance.now() - t0);
      ctx.emitResult({ files: [file], summary: `Invoice ${s.number} for ${s.toName.trim()}, total ${formatMoney(t.total, cur)}.` });
      const lines = [
        { label: 'Client', value: s.toName.trim() },
        { label: 'Line items', value: String(t.lines.length) },
        { label: 'Subtotal', value: formatMoney(t.subtotal, cur) },
      ];
      if (t.discount) lines.push({ label: 'Discount', value: `-${formatMoney(t.discount, cur)}` });
      if (t.tax) lines.push({ label: `${s.taxLabel.trim() || 'Tax'} ${s.taxPct}%`, value: formatMoney(t.tax, cur) });
      lines.push({ label: 'PDF size', value: formatBytes(file.size) });
      ctx.statement({ title: `Invoice ${s.number}`, lines, total: { label: 'TOTAL DUE', value: formatMoney(t.total, cur) }, note: `Built on this device in ${ms} ms.` });
      nextBtn.textContent = `Start the next invoice (${nextInvoiceNumber(s.number)})`;
      save(s);
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : 'The PDF could not be built.');
    } finally { prog.hide(); create.disabled = false; }
  }

  root.append(h('style', null, CSS), h('div', { class: 'ev-inv stack', style: 'gap:16px' },
    h('div', { class: 'row' }, example, h('span', { class: 'muted', style: 'font-size:14px' }, 'For billing your own work. Your details stay in this browser.')),
    h('div', { class: 'grid-2' },
      h('section', { class: 'panel stack', 'aria-labelledby': 'ev-inv-from' }, h('h2', { id: 'ev-inv-from' }, 'From'),
        field('Your name or business', fromName), field('Your details', fromDetails, 'Address, email, phone and tax number, one per line.'),
        field('Logo (PNG or JPG, optional)', logoInput), logoPreview),
      h('section', { class: 'panel stack', 'aria-labelledby': 'ev-inv-to' }, h('h2', { id: 'ev-inv-to' }, 'Bill to'),
        field('Client name', toName), field('Client details', toDetails),
        h('div', { class: 'grid-2', style: 'gap:12px' }, field('Invoice number', number), field('Currency', currency)),
        h('div', { class: 'grid-2', style: 'gap:12px' }, field('Issue date', issue), field('Due date', due)))),
    h('section', { class: 'panel stack', 'aria-labelledby': 'ev-inv-items' }, h('h2', { id: 'ev-inv-items' }, 'Line items'), itemsEl, h('div', { class: 'row' }, addLine)),
    h('div', { class: 'grid-2' },
      h('section', { class: 'panel stack', 'aria-labelledby': 'ev-inv-adj' }, h('h2', { id: 'ev-inv-adj' }, 'Discount and tax'),
        h('div', { class: 'grid-2', style: 'gap:12px' }, field('Discount type', discountType), field('Discount', discount)),
        h('div', { class: 'grid-2', style: 'gap:12px' }, field('Tax name', taxLabel), field('Tax rate (%)', taxPct)),
        field('Notes and payment details', notes),
        h('div', { class: 'field' }, h('span', { class: 'label' }, 'Paper size'), paper)),
      h('section', { class: 'panel stack', 'aria-labelledby': 'ev-inv-tot', 'aria-live': 'polite' }, h('h2', { id: 'ev-inv-tot' }, 'Totals'),
        h('div', { class: 'stat-row' }, h('div', { class: 'stat' }, h('span', null, 'Subtotal'), subEl), h('div', { class: 'stat' }, h('span', null, 'Discount'), discEl), h('div', { class: 'stat' }, taxName, taxEl)),
        h('div', { class: 'ev-inv-total' }, h('div', null, h('p', { class: 'label' }, 'Total due'), totalEl), totalNote),
        problemsEl)),
    h('div', { class: 'row' }, create, nextBtn, clear), prog.el,
  ));
  refreshAll();
}
