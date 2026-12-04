import type { ToolContext } from '../../kit/types';
import { h, input, field, checkbox, debounce, announce } from '../../kit/dom';
import { plural } from '../../kit/format';
import { runJob, isAbort } from '../../kit/job';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { explainRegex, groupNames, supportedFlags, FLAG_TEXT, MATCH_LIMIT, type RegexOutput } from './logic';

const TIMEOUT_MS = 1000;
const MARK_LIMIT = 2000;
const EX_PATTERN = '(?<user>[\\w.+-]+)@(?<domain>[\\w-]+(?:\\.[\\w-]+)+)';
const EX_TEXT = `Write to asha.rao@example.com or support@example.co.uk.
Old address: sam+news@mail.example.org (no longer read).
Not an address: hello@ or @nobody.`;

const CSS = `
.rx-pat { font-family: var(--mono); font-size: 16px; }
.rx-flags { display: flex; flex-wrap: wrap; gap: 0 16px; }
.rx-flags .check span { font-family: var(--mono); font-size: 14px; }
.rx-hl mark { background: var(--amber-soft); color: var(--ink); border-bottom: 2px solid var(--amber); border-radius: 2px; padding: 0 1px; }
.rx-hl mark.rx-alt { background: var(--paper); border-bottom-color: var(--ink-2); outline: 1px solid var(--rule-strong); }
.rx-status { font: 500 14px/1.4 var(--mono); }
.rx-explain { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
.rx-explain li { display: grid; grid-template-columns: 12ch 1fr; gap: 12px; padding: 4px 0; border-bottom: 1px solid var(--rule); }
.rx-explain code { font-family: var(--mono); color: var(--amber-text); word-break: break-all; }
.rx-table td { font-family: var(--mono); font-size: 13px; overflow-wrap: anywhere; }
.rx-table td:nth-child(2), .rx-table td:nth-child(4) { white-space: nowrap; overflow-wrap: normal; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const flagsOn = new Set(['g']);
  const pat = input({ class: 'input rx-pat', placeholder: '\\b(\\w+)@(\\w+)\\.com\\b', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' });
  pat.addEventListener('input', () => schedule());
  const flagWrap = h('div', { class: 'rx-flags', role: 'group', 'aria-label': 'Flags' });
  for (const f of supportedFlags()) {
    const cb = checkbox(`${f} ${FLAG_TEXT[f].split(':')[0]}`, flagsOn.has(f), (v) => { if (v) flagsOn.add(f); else flagsOn.delete(f); run(); });
    cb.title = FLAG_TEXT[f];
    flagWrap.append(cb);
  }
  const text = textInput('Test text', { rows: 8, placeholder: 'Paste the text to search here.', onInput: () => schedule(),
    example: () => { pat.value = EX_PATTERN; return EX_TEXT; } });
  const rep = input({ class: 'input rx-pat', placeholder: 'For example $<user> at $<domain>', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' });
  rep.addEventListener('input', () => schedule());
  const status = h('p', { class: 'rx-status', role: 'status' }, 'Type a pattern to start.');
  const hl = h('pre', { class: 'dv-pre rx-hl', role: 'region', 'aria-label': 'Text with matches highlighted', tabindex: '0' });
  const tbody = h('tbody');
  const groupsWrap = h('div', { class: 'table-wrap', hidden: true }, h('table', { class: 'table rx-table' },
    h('caption', { class: 'sr-only' }, 'Matches and capture groups'),
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Match'), h('th', { scope: 'col' }, 'Group'), h('th', { scope: 'col' }, 'Value'), h('th', { scope: 'col' }, 'Position'))), tbody));
  const replaced = textOutput('After replace', { rows: 6, filename: () => 'replaced.txt', placeholder: 'Type a replacement above to see the result.' });
  const explain = h('ul', { class: 'rx-explain', 'aria-label': 'Pattern explanation' });

  root.append(css('regex-tester', CSS),
    field('Pattern', pat, 'JavaScript syntax, without the surrounding slashes.'),
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Flags'), flagWrap),
    text.el,
    status,
    h('section', { class: 'stack', 'aria-label': 'Matches' }, h('span', { class: 'label' }, 'Matches highlighted'), hl, groupsWrap),
    h('div', { class: 'split' },
      h('div', { class: 'stack' }, field('Replace with (optional)', rep, 'Use $1, $2 or $<name> for groups, $& for the whole match.'), replaced.el),
      h('section', { class: 'stack', 'aria-label': 'Explanation' }, h('span', { class: 'label' }, 'What the pattern means'), explain)));

  let ctrl: AbortController | null = null;
  const schedule = debounce(() => run(), 200);

  function paintExplain(flags: string) {
    const toks = explainRegex(pat.value, flags);
    explain.replaceChildren(...(toks.length ? toks.map((t) => h('li', null, h('code', { style: `padding-left:${t.depth}ch` }, t.token), h('span', { style: `padding-left:${t.depth}ch` }, t.text)))
      : [h('li', null, h('span', { class: 'muted' }, 'The explanation appears here.'))]));
  }

  async function run() {
    ctrl?.abort();
    const flags = [...flagsOn].join('');
    paintExplain(flags);
    const pattern = pat.value;
    const body = text.area.value;
    if (!pattern) {
      status.textContent = 'Type a pattern to start.'; hl.replaceChildren(body); groupsWrap.hidden = true; replaced.set(''); ctx.error(null); return;
    }
    try { new RegExp(pattern, flags); } catch (e) {
      status.textContent = 'Invalid pattern.'; hl.replaceChildren(body); groupsWrap.hidden = true; replaced.set('');
      ctx.error(`This pattern is not valid: ${(e as Error).message.replace(/^Invalid regular expression:\s*/, '')}`);
      return;
    }
    const my = new AbortController(); ctrl = my;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; my.abort(); }, TIMEOUT_MS);
    try {
      const r = await runJob<RegexOutput>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { pattern, flags, text: body, replace: rep.value ? rep.value : null }, { signal: my.signal });
      clearTimeout(timer);
      if (ctrl !== my) return;
      ctx.error(null);
      paint(r, body);
    } catch (e) {
      clearTimeout(timer);
      if (timedOut) {
        status.textContent = 'Stopped after 1 second.'; groupsWrap.hidden = true; replaced.set(''); hl.replaceChildren(body);
        ctx.error('This pattern took longer than 1 second on this text, so it was stopped to keep the page responsive. It probably backtracks too much: avoid nested quantifiers such as (a+)+ or (.*)*.');
        return;
      }
      if (isAbort(e) || ctrl !== my) return;
      ctx.error(`Matching failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  function paint(r: RegexOutput, body: string) {
    const n = r.matches.length;
    status.textContent = n ? `${plural(n, 'match', 'matches')}${r.truncated ? ` (stopped at ${MATCH_LIMIT})` : ''}, ${plural(r.groupCount, 'group')}` : 'No matches.';
    announce(status.textContent);
    const frag: (string | HTMLElement)[] = [];
    let pos = 0;
    r.matches.slice(0, MARK_LIMIT).forEach((m, k) => {
      if (m.index < pos) return;
      frag.push(body.slice(pos, m.index));
      frag.push(h('mark', { class: k % 2 ? 'rx-alt' : '' }, m.text || '​'));
      pos = m.end;
    });
    frag.push(body.slice(pos));
    hl.replaceChildren(...frag);
    const rows: HTMLElement[] = [];
    const names = groupNames(pat.value);
    r.matches.slice(0, 200).forEach((m, k) => {
      rows.push(h('tr', null, h('td', null, String(k + 1)), h('td', null, 'whole match'), h('td', null, JSON.stringify(m.text)), h('td', null, `${m.index} to ${m.end}`)));
      m.groups.forEach((g, gi) => {
        const name = names[gi];
        rows.push(h('tr', null, h('td', null, ''), h('td', null, `${gi + 1}${name ? ` (${name})` : ''}`), h('td', null, g === null ? 'not matched' : JSON.stringify(g)), h('td', null, '')));
      });
    });
    tbody.replaceChildren(...rows);
    groupsWrap.hidden = !n;
    replaced.set(r.replaced ?? '');
  }

  paintExplain('g');
}
