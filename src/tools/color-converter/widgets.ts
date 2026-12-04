/** A labelled colour field: a text box that takes any CSS colour, plus a native picker kept in sync. */
import { h, input, id } from '../../kit/dom';
import { parseColor, toHex6, type Parsed } from './logic';

export interface ColorField {
  el: HTMLDivElement;
  text: HTMLInputElement;
  picker: HTMLInputElement;
  /** Current parsed colour (last valid one). */
  value(): Parsed;
  set(text: string): void;
  valid(): boolean;
}

export const COLOR_FIELD_CSS = `
.cf-row { display: flex; gap: 8px; align-items: center; }
.cf-row .input { flex: 1; min-width: 0; font-family: var(--mono); font-size: 15px; }
.cf-row input[type='color'] { flex: none; cursor: pointer; }
.cf-row .input[aria-invalid='true'] { border-color: var(--err); }
`;

/**
 * onChange fires with the parsed colour when the text is valid; onInvalid fires with the raw text otherwise.
 */
export function colorField(label: string, initial: string, onChange: (c: Parsed) => void, onInvalid: (raw: string) => void): ColorField {
  const text = input({ type: 'text', value: initial, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' });
  text.id = id('color');
  const picker = h('input', { type: 'color', 'aria-label': `${label} picker` }) as HTMLInputElement;
  let current = parseColor(initial) || parseColor('#000000')!;
  let ok = true;
  picker.value = toHex6(current);
  text.addEventListener('input', () => {
    const c = parseColor(text.value);
    if (!c) { ok = false; text.setAttribute('aria-invalid', 'true'); onInvalid(text.value); return; }
    ok = true; text.removeAttribute('aria-invalid');
    current = c; picker.value = toHex6(c); onChange(c);
  });
  picker.addEventListener('input', () => {
    const c = parseColor(picker.value)!;
    // Keep the alpha the text had, the native picker has no alpha.
    current = { ...c, a: current.a };
    text.value = current.a < 1 ? `${picker.value}${Math.round(current.a * 255).toString(16).padStart(2, '0')}` : picker.value;
    ok = true; text.removeAttribute('aria-invalid');
    onChange(current);
  });
  const el = h('div', { class: 'field' }, h('label', { for: text.id }, label), h('div', { class: 'cf-row' }, text, picker)) as HTMLDivElement;
  return {
    el, text, picker,
    value: () => current,
    valid: () => ok,
    set(v) { text.value = v; const c = parseColor(v); if (c) { current = c; picker.value = toHex6(c); ok = true; text.removeAttribute('aria-invalid'); } },
  };
}
