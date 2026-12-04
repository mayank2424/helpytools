/** A labelled "add a city or zone" control: text input with suggestions, plus an Add button. */
import { h, field, input, button, id } from '../../kit/dom';
import { zoneOptions, resolveZone } from './zones';

let listId: string | null = null;

/** One shared <datalist> per page with every city and zone. */
function datalist(): string {
  if (listId && document.getElementById(listId)) return listId;
  listId = id('ev-zones');
  const dl = h('datalist', { id: listId }, zoneOptions().map((o) => h('option', { value: o.label })));
  document.body.appendChild(dl);
  return listId;
}

export interface ZonePicker { el: HTMLElement; input: HTMLInputElement }

/**
 * onPick gets a valid IANA zone. onBad gets the typed text when nothing matches.
 */
export function zonePicker(label: string, onPick: (zone: string) => void, onBad: (text: string) => void, buttonLabel = 'Add'): ZonePicker {
  const inp = input({ type: 'text', list: datalist(), placeholder: 'City or zone, e.g. Tokyo', autocomplete: 'off', spellcheck: 'false', 'data-zone-search': '' });
  const add = () => {
    const z = resolveZone(inp.value);
    if (!z) { onBad(inp.value.trim()); return; }
    inp.value = '';
    onPick(z);
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  const btn = button(buttonLabel, add, 'ghost');
  const hint = h('p', { class: 'muted', style: 'font-size:13px', id: id('ev-zp-hint') }, 'Type a city such as Mumbai or a zone such as Europe/Paris.');
  inp.setAttribute('aria-describedby', hint.id);
  const el = h('div', { class: 'ev-zp' },
    h('style', null, '.ev-zp { display: flex; flex-direction: column; gap: 6px; } .ev-zp__row { display: flex; gap: 10px; align-items: flex-end; } .ev-zp__row > .field { flex: 1 1 auto; }'),
    h('div', { class: 'ev-zp__row' }, field(label, inp), btn), hint);
  return { el, input: inp };
}
