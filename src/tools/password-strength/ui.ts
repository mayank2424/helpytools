import type { ToolContext } from '../../kit/types';
import { h, input, field, checkbox, loader, announce, debounce } from '../../kit/dom';
import { css } from '../json-formatter/devkit';
import type { Lists } from './logic';

const CSS = `
.ps-meter { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; max-width: 360px; }
.ps-meter span { height: 8px; border-radius: 999px; background: var(--rule); }
.ps-meter[data-score='0'] span:nth-child(-n+1) { background: var(--err); }
.ps-meter[data-score='1'] span:nth-child(-n+2) { background: var(--err); }
.ps-meter[data-score='2'] span:nth-child(-n+3) { background: var(--amber); }
.ps-meter[data-score='3'] span:nth-child(-n+4) { background: var(--ok); }
.ps-meter[data-score='4'] span { background: var(--ok); }
.ps-verdict { font: 600 20px/1.3 var(--sans); margin: 0; }
.ps-parts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.ps-parts li { padding: 10px 12px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); font-size: 14px; overflow-wrap: anywhere; }
.ps-kind { font: 600 12px/1 var(--mono); text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); margin-right: 8px; }
.ps-tips { margin: 0; padding-left: 20px; }
`;

const KIND: Record<string, string> = { common: 'Common password', word: 'Word', keyboard: 'Keyboard walk', sequence: 'Sequence', repeat: 'Repeat', date: 'Date', year: 'Year', brute: 'Random part' };

export function mount(root: HTMLElement, ctx: ToolContext) {
  let lists: Lists | null = null;
  let logic: typeof import('./logic') | null = null;
  const pw = input({ type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', maxlength: '128' });
  const show = checkbox('Show password', false, (v) => { pw.type = v ? 'text' : 'password'; });
  const wait = loader('the password lists', 'Bundled with the page. Your password never leaves it.');
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const meter = h('div', { class: 'ps-meter', 'aria-hidden': 'true' }, h('span'), h('span'), h('span'), h('span'), h('span'));

  const render = () => {
    if (!lists || !logic) return;
    const v = pw.value;
    ctx.error(null);
    if (!v) { out.replaceChildren(h('p', { class: 'muted' }, 'Type a password to see how strong it is.')); return; }
    const e = logic.estimate(v, lists);
    const s = logic.score(e.log10);
    meter.dataset.score = String(s);
    const times = logic.crackTimes(e.log10);
    const tips = logic.advice(v, e);
    const guesses = e.log10 < 15 ? Math.round(10 ** e.log10).toLocaleString('en-US') : `10 to the power ${Math.floor(e.log10)}`;
    out.replaceChildren(...[
      h('p', { class: 'ps-verdict', id: 'ps-verdict' }, logic.SCORE_LABEL[s]),
      meter,
      h('div', { class: 'stat-row' },
        h('div', { class: 'stat' }, h('span', { class: 'label' }, 'Estimated guesses'), h('strong', { class: 'mono' }, guesses)),
        h('div', { class: 'stat' }, h('span', { class: 'label' }, 'Equivalent bits'), h('strong', { class: 'mono' }, String(Math.round(e.bits)))),
        h('div', { class: 'stat' }, h('span', { class: 'label' }, 'Length'), h('strong', { class: 'mono' }, String([...v].length)))),
      v.length > logic.MAX_LEN ? h('p', { class: 'muted' }, `Only the first ${logic.MAX_LEN} characters are analysed.`) : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('caption', { class: 'label', style: 'text-align:left' }, 'Time to crack'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Attack'), h('th', { scope: 'col' }, 'Expected'), h('th', { scope: 'col' }, 'Worst case'))),
        h('tbody', null, times.map((t) => h('tr', null,
          h('td', null, h('strong', null, t.label), h('br'), h('span', { class: 'muted dv-small' }, t.detail)),
          h('td', null, t.expected), h('td', null, t.worst)))))),
      h('h3', { class: 'label' }, 'What an attacker would see'),
      h('ol', { class: 'ps-parts' }, e.parts.map((p) => h('li', null, h('span', { class: 'ps-kind' }, KIND[p.kind]),
        p.kind === 'brute' ? `"${p.token}": no pattern found, guessed character by character from ${e.pool} possible characters.` : p.note))),
      tips.length ? h('div', { class: 'stack', style: 'gap:6px' }, h('h3', { class: 'label' }, 'How to improve it'), h('ul', { class: 'ps-tips' }, tips.map((t) => h('li', null, t)))) : null,

    ].filter((x): x is HTMLElement => !!x));
    announceLater(`${logic.SCORE_LABEL[s]}. Offline fast hash, expected ${times[3].expected}.`);
  };
  const announceLater = debounce((m: string) => announce(m), 800);
  pw.addEventListener('input', debounce(render, 80));

  root.append(css('password-strength', CSS),
    h('p', { class: 'notice' }, 'Your password is checked on this page only. It is never sent, saved or logged.'),
    field('Password', pw), show, wait, out);

  (async () => {
    try {
      const [l, c, w] = await Promise.all([import('./logic'), import('./common'), import('../passphrase-generator/eff-words')]);
      logic = l; lists = l.buildLists(c.COMMON, w.EFF_WORDS);
      wait.remove(); render();
    } catch {
      wait.remove(); ctx.error('The password lists did not load. Reload the page and try again.');
    }
  })();
}
