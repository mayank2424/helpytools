import type { ToolContext } from '../../kit/types';
import { h, button, copyButton, checkbox, field, select, range, loader, announce } from '../../kit/dom';
import { css, textOutput } from '../json-formatter/devkit';
import { makePhrase, phraseBits, type Caps } from './logic';

const CSS = `
.pp-main { font: 600 clamp(18px, 3.2vw, 26px)/1.4 var(--mono); overflow-wrap: anywhere; padding: 16px 18px; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; min-height: 64px; }
.pp-len { display: flex; gap: 12px; align-items: center; }
.pp-bits { font: 500 14px/1.4 var(--mono); margin: 0; }
.pp-credit { font-size: 13px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let words = 6, sep = '-', caps: Caps = 'none', num = false, count = 1;
  let LIST: string[] | null = null;
  const main = h('output', { class: 'pp-main', 'aria-label': 'Generated passphrase' });
  const bits = h('p', { class: 'pp-bits', id: 'pp-bits' });
  const list = textOutput('All generated', { rows: 6, filename: () => 'passphrases.txt' });
  list.el.hidden = true;
  const copyMain = copyButton(() => main.textContent || '');
  copyMain.classList.remove('btn--sm', 'btn--ghost');
  const wordsOut = h('output', { class: 'mono' }, String(words));
  const wordsRange = range(3, 12, 1, words, (v) => { words = v; wordsOut.textContent = String(v); gen(); });
  wordsRange.setAttribute('aria-label', 'Number of words');
  const wait = loader('the EFF word list', 'Bundled with the page. Nothing is uploaded.');

  root.append(css('passphrase-generator', CSS),
    h('div', { class: 'panel stack' },
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Words'), h('div', { class: 'pp-len' }, wordsRange, wordsOut)),
      h('div', { class: 'toolbar' },
        field('Separator', select([{ value: '-', label: 'Hyphen (-)' }, { value: ' ', label: 'Space' }, { value: '.', label: 'Period (.)' }, { value: '_', label: 'Underscore (_)' }, { value: ',', label: 'Comma (,)' }, { value: '', label: 'None' }], sep, (v) => { sep = v; gen(); })),
        field('Capitals', select([{ value: 'none', label: 'None' }, { value: 'first', label: 'First letter of each word' }, { value: 'all', label: 'ALL CAPS' }], caps, (v) => { caps = v as Caps; gen(); })),
        field('How many', select(['1', '5', '10', '20'], '1', (v) => { count = Number(v); gen(); }))),
      checkbox('Add a digit to one word', false, (v) => { num = v; gen(); })),
    wait,
    h('div', { class: 'stack' }, main, h('div', { class: 'row' }, copyMain, button('Generate new', () => gen(), 'ghost')), bits),
    list.el,
    h('p', { class: 'muted pp-credit' }, 'Words from the ',
      h('a', { href: 'https://www.eff.org/dice', rel: 'noopener' }, 'EFF Large Wordlist'), ' by the Electronic Frontier Foundation, used under ',
      h('a', { href: 'https://creativecommons.org/licenses/by/3.0/us/', rel: 'noopener' }, 'CC BY 3.0 US'), '.'));

  function gen() {
    if (!LIST) return;
    ctx.error(null);
    const o = { words, separator: sep, caps, number: num };
    const out = Array.from({ length: count }, () => makePhrase(LIST!, o));
    main.textContent = out[0];
    list.el.hidden = count === 1;
    list.set(out.join('\n'));
    const b = phraseBits(o, LIST.length);
    bits.textContent = `About ${b.toFixed(1)} bits of entropy: ${words} words from a list of ${LIST.length.toLocaleString('en-US')}${num ? ', plus a digit in a random word' : ''}.${sep === '' && caps === 'none' ? ' With no separator and no capitals, word boundaries can blur, so a few phrases are easier to guess than this.' : ''}`;
    announce(`New passphrase, about ${Math.round(b)} bits.`);
  }

  import('./eff-words').then((m) => { LIST = m.EFF_WORDS; wait.remove(); gen(); })
    .catch(() => { wait.remove(); ctx.error('The word list did not load. Reload the page and try again.'); });
}
