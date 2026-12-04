import type { ToolContext } from '../../kit/types';
import { h, field, input } from '../../kit/dom';
import { liveTool, TEXT_ACCEPT, DOCX_ACCEPT } from '../word-counter/text-ui';
import { analyse, easeBand } from './logic';

const SAMPLE = `Our new library opens on Monday. It has more books, quieter rooms and longer hours.

The decision to extend the opening hours was made by the council after a consultation process that was carried out over several months and involved residents, local schools, community groups and the staff who will be working the additional evening shifts that the new timetable requires.

Come and see it. Bring a friend.`;

const CSS = `
.rc__score { display: flex; flex-wrap: wrap; gap: 12px 28px; align-items: flex-end; }
.rc__band { font: 600 18px/1.2 var(--sans); }
.rc__text { max-height: 480px; font-family: var(--sans); font-size: 15px; line-height: 1.7; }
.rc__long { background: var(--amber-soft); border-radius: 3px; }
.rc__vlong { background: color-mix(in srgb, var(--amber) 35%, transparent); border-radius: 3px; }
.rc__pass { text-decoration: underline wavy var(--err); text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
.rc__key { display: flex; flex-wrap: wrap; gap: 8px 18px; font-size: 13px; }
.rc__key span { padding: 1px 6px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const longAt = input({ type: 'number', min: '10', max: '80', value: '20', inputmode: 'numeric' });
  longAt.addEventListener('input', () => tool.refresh());
  const ease = h('p', { class: 'big-num' }, '0');
  const band = h('p', { class: 'rc__band' });
  const stats = h('div', { class: 'stat-row' });
  const view = h('div', { class: 'out rc__text', role: 'region', 'aria-label': 'Your text with long sentences and passive voice marked', tabindex: '0' });
  const stat = (label: string, v: string | number) => h('div', { class: 'stat' }, h('b', null, String(v)), h('span', null, label));

  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    accept: [...TEXT_ACCEPT, ...DOCX_ACCEPT],
    output: 'none',
    placeholder: 'Paste English text here, or drop a .txt, .md or .docx file.',
    compute(text) {
      const r = analyse(text);
      const limit = Number(longAt.value) || 20;
      if (!r.words) {
        ease.textContent = '0'; band.textContent = ''; stats.replaceChildren(); view.replaceChildren(h('span', { class: 'muted' }, 'Your text appears here with long sentences highlighted.'));
        return {};
      }
      const b = easeBand(r.ease);
      ease.textContent = String(r.ease);
      band.textContent = `${b.label}: ${b.school} reading level`;
      const long = r.items.filter((s) => s.words > limit).length;
      const passive = r.items.reduce((n, s) => n + s.passive.length, 0);
      stats.replaceChildren(stat('Grade level', r.grade), stat('Words per sentence', r.wordsPerSentence), stat('Syllables per word', r.syllablesPerWord), stat('Long sentences', long), stat('Passive hints', passive), stat('Words', r.words.toLocaleString('en-US')));
      const frag = document.createDocumentFragment();
      let at = 0;
      for (const s of r.items.slice(0, 5000)) {
        if (s.start < at) continue;
        frag.append(text.slice(at, s.start));
        const cls = s.words > limit * 1.5 ? 'rc__vlong' : s.words > limit ? 'rc__long' : '';
        const span = h('span', cls ? { class: cls, title: `${s.words} words` } : null);
        let p = 0;
        for (const ph of s.passive) {
          const i = s.text.indexOf(ph, p);
          if (i < 0) continue;
          span.append(s.text.slice(p, i), h('span', { class: 'rc__pass', title: 'Possible passive voice' }, ph));
          p = i + ph.length;
        }
        span.append(s.text.slice(p));
        frag.append(span);
        at = s.end;
      }
      frag.append(text.slice(at, at + 200_000));
      view.replaceChildren(frag);
      return { status: `${r.sentences} sentences, ${r.syllables.toLocaleString('en-US')} syllables, ${r.complexWords} words of three or more syllables.` };
    },
  });
  tool.slot.append(
    h('style', null, CSS),
    h('div', { class: 'rc__score' }, h('div', null, h('p', { class: 'label' }, 'Flesch reading ease'), ease), band),
    stats,
    h('div', { class: 'tx__opts' }, field('Long sentence over (words)', longAt)),
    h('div', { class: 'rc__key', 'aria-hidden': 'true' }, h('span', { class: 'rc__long' }, 'Long sentence'), h('span', { class: 'rc__vlong' }, 'Very long sentence'), h('span', { class: 'rc__pass' }, 'Possible passive voice (heuristic)')),
    view,
    h('p', { class: 'muted', style: 'font-size:13px' }, 'Reading ease = 206.835 - 1.015 x words per sentence - 84.6 x syllables per word (Flesch, 1948). Grade = 0.39 x words per sentence + 11.8 x syllables per word - 15.59 (Kincaid et al., 1975). Syllables are estimated with English spelling rules.'),
  );
  tool.refresh();
}
