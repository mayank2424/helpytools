/** Small page-side pieces shared by the editor family (editor, add text, blur, framer). */
import { h, id } from '../../kit/dom';

export const SWATCHES: { hex: string; name: string }[] = [
  { hex: '#FFFFFF', name: 'White' }, { hex: '#1B1A17', name: 'Ink' }, { hex: '#E9A23B', name: 'Amber' },
  { hex: '#D7392B', name: 'Red' }, { hex: '#2F6FDB', name: 'Blue' }, { hex: '#2F9E44', name: 'Green' }, { hex: '#FFD43B', name: 'Yellow' },
];

export const WIDGET_CSS = `
.iw-colors { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.iw-sw { width: 44px; height: 44px; border-radius: 8px; border: 1.5px solid var(--rule-strong); padding: 0; cursor: pointer; position: relative; }
.iw-sw[aria-pressed=true] { border-color: var(--ink); box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--ink); }
.iw-sw:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
.iw-custom { display: inline-flex; align-items: center; gap: 6px; font: 500 12px/1 var(--mono); color: var(--muted); }
`;

/** A labelled colour choice: preset swatches plus the system colour picker. */
export function colorChoice(label: string, value: string, onChange: (hex: string, commit: boolean) => void) {
  let cur = value.toUpperCase();
  const lid = id('cl');
  const custom = h('input', { type: 'color', value: cur.toLowerCase(), 'aria-label': `${label}: custom colour` }) as HTMLInputElement;
  const btns = SWATCHES.map((s) => h('button', { type: 'button', class: 'iw-sw', style: `background:${s.hex}`, 'aria-label': s.name, title: s.name, 'aria-pressed': 'false', onclick: () => { set(s.hex); onChange(s.hex, true); } }));
  custom.addEventListener('input', () => { set(custom.value); onChange(cur, false); });
  custom.addEventListener('change', () => { set(custom.value); onChange(cur, true); });
  const set = (hex: string) => {
    cur = hex.toUpperCase();
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(SWATCHES[i].hex === cur)));
    if (custom.value.toUpperCase() !== cur) custom.value = cur.toLowerCase();
  };
  set(cur);
  const el = h('div', { class: 'field' }, h('span', { class: 'label', id: lid }, label),
    h('div', { class: 'iw-colors', role: 'group', 'aria-labelledby': lid }, btns, h('label', { class: 'iw-custom' }, custom, 'Custom')));
  return { el, set, get value() { return cur; } };
}

/** Is focus in a place where typing keys belong to the control (so shortcuts should stay out)? */
export function typingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  if (el.tagName === 'TEXTAREA' || el.isContentEditable || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') return !['range', 'checkbox', 'radio', 'button', 'color'].includes((el as HTMLInputElement).type);
  return false;
}
