import type { ToolContext } from '../../kit/types';
import { h, button, copyButton, checkbox, segmented, field, select, range, input, announce } from '../../kit/dom';
import { css, textOutput } from '../json-formatter/devkit';
import { password, passwordBits, poolFor, passphrase, phraseBits, strength, type SetName } from './logic';

const CSS = `
.pw-main { font: 600 clamp(18px, 3.2vw, 26px)/1.35 var(--mono); word-break: break-all; padding: 16px 18px; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; min-height: 64px; }
.pw-meter { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; max-width: 320px; }
.pw-meter span { height: 8px; border-radius: 999px; background: var(--rule); }
.pw-meter[data-level='0'] span:nth-child(-n+1) { background: var(--err); }
.pw-meter[data-level='1'] span:nth-child(-n+2) { background: var(--amber); }
.pw-meter[data-level='2'] span:nth-child(-n+3) { background: var(--ok); }
.pw-meter[data-level='3'] span { background: var(--ok); }
.pw-strength { font: 500 14px/1.4 var(--mono); }
.pw-len { display: flex; gap: 12px; align-items: center; }
.pw-len input[type='number'] { width: 96px; }
`;

/** PRESET keys: `length` (4 to 128), `lower`, `upper`, `digits`, `symbols`, `avoid` (booleans), `hex` (true: hex digits only). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const p = ctx.preset;
  let mode: 'password' | 'phrase' = 'password';
  let length = typeof p.length === 'number' && Number.isInteger(p.length) && p.length >= 4 && p.length <= 128 ? p.length : 20;
  const sets = new Set<SetName>(['lower', 'upper', 'digits', 'symbols']);
  const hexOnly = p.hex === true;
  if (hexOnly) { sets.clear(); sets.add('hex'); } else {
    const off = (['lower', 'upper', 'digits', 'symbols'] as const).filter((k) => p[k] === false);
    if (off.length < 4) off.forEach((k) => sets.delete(k));
  }
  let avoid = !hexOnly && p.avoid === true;
  let requireEach = true;
  let words = 6;
  let sep = '-';
  let cap = false;
  let addNum = false;
  let count = 1;
  let WORDS: string[] | null = null;

  const main = h('output', { class: 'pw-main', 'aria-label': 'Generated password' });
  const meter = h('div', { class: 'pw-meter', 'aria-hidden': 'true' }, h('span'), h('span'), h('span'), h('span'));
  const strengthText = h('p', { class: 'pw-strength' });
  const list = textOutput('All generated', { rows: 6, filename: () => (mode === 'phrase' ? 'passphrases.txt' : 'passwords.txt') });
  list.el.hidden = true;
  const copyMain = copyButton(() => main.textContent || '');
  copyMain.classList.remove('btn--sm', 'btn--ghost');

  // Password controls.
  const lenNum = input({ type: 'number', min: '4', max: '128', value: String(length), inputmode: 'numeric', 'aria-label': 'Length in characters' });
  const lenRange = range(4, 128, 1, length, (v) => { length = v; lenNum.value = String(v); gen(); });
  lenRange.setAttribute('aria-label', 'Length slider');
  lenNum.addEventListener('input', () => { const v = Number(lenNum.value); if (Number.isInteger(v) && v >= 4 && v <= 128) { length = v; lenRange.value = String(v); ctx.error(null); gen(); } else ctx.error('Length must be a whole number from 4 to 128.'); });
  const setBox = (name: SetName, label: string) => checkbox(label, sets.has(name), (v) => { if (v) sets.add(name); else sets.delete(name); gen(); });
  const pwControls = h('div', { class: 'stack' },
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Length'), h('div', { class: 'pw-len' }, lenRange, lenNum)),
    hexOnly ? h('p', { class: 'muted', 'data-pw-hex': '' }, 'Characters: hexadecimal digits 0 to 9 and a to f, 4 bits each.') : null,
    hexOnly ? null : h('div', { class: 'row', style: 'gap:0 18px', role: 'group', 'aria-label': 'Characters' },
      setBox('lower', 'Lowercase a to z'), setBox('upper', 'Uppercase A to Z'), setBox('digits', 'Digits 0 to 9'), setBox('symbols', 'Symbols !#$%')),
    hexOnly ? null : h('div', { class: 'row', style: 'gap:0 18px' },
      checkbox('Avoid look-alikes (I l 1 O 0 o)', avoid, (v) => { avoid = v; gen(); }),
      checkbox('At least one of each kind', true, (v) => { requireEach = v; gen(); })));

  // Passphrase controls.
  const wordsOut = h('output', { class: 'mono' }, String(words));
  const wordsRange = range(3, 12, 1, words, (v) => { words = v; wordsOut.textContent = String(v); gen(); });
  wordsRange.setAttribute('aria-label', 'Number of words');
  const phraseControls = h('div', { class: 'stack', hidden: true },
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Words'), h('div', { class: 'pw-len' }, wordsRange, wordsOut)),
    h('div', { class: 'toolbar' },
      field('Separator', select([{ value: '-', label: 'Hyphen (-)' }, { value: ' ', label: 'Space' }, { value: '.', label: 'Period (.)' }, { value: '_', label: 'Underscore (_)' }, { value: '', label: 'None' }], sep, (v) => { sep = v; gen(); })),
      checkbox('Capitalize words', false, (v) => { cap = v; gen(); }),
      checkbox('Add a number', false, (v) => { addNum = v; gen(); })));

  const seg = segmented('Kind', [{ value: 'password', label: 'Password' }, { value: 'phrase', label: 'Passphrase' }], mode, (v) => {
    mode = v as typeof mode; pwControls.hidden = mode !== 'password'; phraseControls.hidden = mode !== 'phrase'; gen();
  });
  const countSel = select(['1', '5', '10', '20'], '1', (v) => { count = Number(v); gen(); });

  root.append(css('password-generator', CSS),
    h('div', { class: 'toolbar' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Kind'), seg), field('How many', countSel)),
    h('div', { class: 'panel stack' }, pwControls, phraseControls),
    h('div', { class: 'stack' }, main, h('div', { class: 'row' }, copyMain, button('Generate new', () => gen(), 'ghost')), meter, strengthText),
    list.el);

  async function gen() {
    let out: string[];
    let bits: number;
    try {
      if (mode === 'password') {
        const pool = poolFor({ sets: [...sets], avoidLookalike: avoid }).join('');
        if (!pool.length) { ctx.error('Pick at least one kind of character: lowercase, uppercase, digits or symbols.'); return; }
        out = Array.from({ length: count }, () => password({ length, sets: [...sets], avoidLookalike: avoid, requireEach }));
        bits = passwordBits(length, pool.length);
        strengthText.dataset.detail = `${length} characters from a pool of ${pool.length}`;
      } else {
        if (!WORDS) WORDS = (await import('./words')).WORDS;
        const o = { words, separator: sep, capitalize: cap, addNumber: addNum };
        out = Array.from({ length: count }, () => passphrase(WORDS!, o));
        bits = phraseBits(o, WORDS.length);
        strengthText.dataset.detail = `${words} words from a list of ${WORDS.length.toLocaleString('en-US')}`;
      }
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); return; }
    ctx.error(null);
    main.textContent = out[0];
    list.el.hidden = count === 1;
    list.set(out.join('\n'));
    const s = strength(bits);
    meter.dataset.level = String(s.level);
    strengthText.textContent = `${s.label}: about ${Math.round(bits)} bits (${strengthText.dataset.detail}).`;
    announce(`New ${mode === 'phrase' ? 'passphrase' : 'password'}. ${s.label}, about ${Math.round(bits)} bits.`);
  }
  gen();
}
