import type { ToolContext } from '../../kit/types';
import { h, button, input, checkbox, segmented, field, debounce, announce } from '../../kit/dom';
import { css, textOutput } from '../json-formatter/devkit';
import { uuidV4, v7Generator, ulidGenerator, inspect } from './logic';

type Kind = 'v4' | 'v7' | 'ulid';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let kind: Kind = 'v4';
  let upper = false;
  let hyphens = true;
  const v7 = v7Generator();
  const ulid = ulidGenerator();

  const count = input({ type: 'number', min: '1', max: '1000', value: '1', inputmode: 'numeric' });
  const out = textOutput('Generated IDs', { rows: 8, filename: () => `${kind === 'ulid' ? 'ulids' : `uuids-${kind}`}.txt` });
  const upperBox = checkbox('Uppercase', false, (v) => { upper = v; gen(); });
  const hyphenBox = checkbox('Hyphens', true, (v) => { hyphens = v; gen(); });
  const seg = segmented('Type', [{ value: 'v4', label: 'UUID v4' }, { value: 'v7', label: 'UUID v7' }, { value: 'ulid', label: 'ULID' }], kind, (v) => { kind = v as Kind; hyphenBox.hidden = kind === 'ulid'; gen(); });
  count.addEventListener('input', debounce(() => gen(), 200));

  function gen() {
    const n = Number(count.value);
    if (!Number.isInteger(n) || n < 1 || n > 1000) { ctx.error('Enter how many to generate, a whole number from 1 to 1000.'); return; }
    ctx.error(null);
    const make = kind === 'v4' ? () => uuidV4() : kind === 'v7' ? v7 : ulid;
    const list = Array.from({ length: n }, () => {
      let s = make();
      if (kind !== 'ulid' && !hyphens) s = s.replace(/-/g, '');
      return upper ? s.toUpperCase() : kind === 'ulid' ? s : s.toLowerCase();
    });
    out.set(list.join('\n'));
    announce(n === 1 ? 'New ID generated.' : `${n} new IDs generated.`);
  }

  // Inspector.
  const insp = input({ placeholder: 'Paste a UUID or ULID', spellcheck: 'false', autocomplete: 'off' });
  const inspOut = h('dl', { class: 'kv', 'aria-live': 'polite' });
  insp.addEventListener('input', debounce(() => {
    const v = insp.value.trim();
    if (!v) { inspOut.replaceChildren(); return; }
    const r = inspect(v);
    if ('error' in r) { inspOut.replaceChildren(h('dt', null, 'Result'), h('dd', { class: 'dv-bad' }, r.error)); return; }
    const rows: [string, string][] = [['Type', r.kind]];
    if (r.variant) rows.push(['Variant', r.variant]);
    if (r.time) rows.push(['Created (UTC)', r.time.toISOString()], ['Created (local)', r.time.toLocaleString()]);
    if (r.note) rows.push(['Note', r.note]);
    inspOut.replaceChildren(...rows.flatMap(([k, v2]) => [h('dt', null, k), h('dd', null, v2)]));
  }, 150));

  root.append(css('uuid-generator'),
    h('div', { class: 'toolbar' },
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Type'), seg),
      field('How many (1 to 1000)', count),
      upperBox, hyphenBox,
      button('Generate new', () => gen(), '', {})),
    out.el,
    h('section', { class: 'panel stack', 'aria-label': 'Decode a UUID or ULID' },
      h('h2', { style: 'font-size:18px' }, 'Decode a UUID or ULID'),
      field('UUID or ULID', insp), inspOut));
  gen();
}
