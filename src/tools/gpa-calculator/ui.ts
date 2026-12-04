import type { ToolContext } from '../../kit/types';
import { h, field, input, select, announce, debounce, copyButton } from '../../kit/dom';
import { gpa, gradePoints, type Scale } from './logic';

const css = `
.ev-gpa { display: grid; gap: 16px; }
.ev-gpa__top { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; justify-content: space-between; }
.ev-gpa__rows { display: grid; gap: 8px; }
.ev-gpa__row { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) auto; gap: 8px; align-items: center; }
.ev-gpa__row .input { min-width: 0; }
.ev-gpa__row .input[data-gpa-grade], .ev-gpa__row .input[data-gpa-credits] { font-family: var(--mono); }
.ev-gpa__head { font-size: 12.5px; font-weight: 600; color: var(--ink-2); }
.ev-gpa__x { width: 36px; height: 36px; border: 0; border-radius: 10px; background: transparent; color: var(--muted); font-size: 20px; cursor: pointer; }
.ev-gpa__x:hover { background: var(--surface-2); color: var(--ink); }
.ev-gpa__res { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px 18px; padding: 18px; border-radius: 16px; background: var(--surface-2); }
.ev-gpa__num { font: 700 clamp(30px, 5vw, 42px)/1 var(--mono); letter-spacing: -0.03em; color: var(--accent-ink); }
.ev-gpa__meta { font-size: 14px; color: var(--ink-2); flex: 1; min-width: 200px; }
.ev-gpa__prev { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: 12px; }
@media (max-width: 560px) { .ev-gpa__row { grid-template-columns: minmax(0, 1fr) 76px 70px auto; } }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let scale: Scale = '4';
  const rows = h('div', { class: 'ev-gpa__rows' });
  const num = h('output', { class: 'ev-gpa__num', 'data-gpa-result': '', 'aria-live': 'polite' });
  const meta = h('p', { class: 'ev-gpa__meta' });
  const prevG = input({ type: 'text', inputmode: 'decimal', placeholder: 'e.g. 3.2', autocomplete: 'off', 'data-gpa-prev': '' });
  const prevC = input({ type: 'text', inputmode: 'decimal', placeholder: 'e.g. 45', autocomplete: 'off', 'data-gpa-prev-credits': '' });
  const say = debounce((m: string) => announce(m), 900);
  let text = '';
  const copy = copyButton(() => text);
  const n = (s: string) => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const inv = (el: HTMLInputElement, bad: boolean) => { if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); };

  const render = (user = true) => {
    const list = Array.from(rows.querySelectorAll<HTMLElement>('.ev-gpa__row')).map((r) => {
      const g = r.querySelector<HTMLInputElement>('[data-gpa-grade]')!, c = r.querySelector<HTMLInputElement>('[data-gpa-credits]')!;
      const p = g.value.trim() ? gradePoints(g.value, scale) : null;
      inv(g, g.value.trim() !== '' && p === null); inv(c, c.value.trim() !== '' && Number.isNaN(n(c.value)));
      return { points: p ?? NaN, credits: n(c.value) };
    });
    const pg = n(prevG.value), pc = n(prevC.value);
    const earlier = Number.isFinite(pg) && Number.isFinite(pc) && pg <= Number(scale) ? { gpa: pg, credits: pc } : undefined;
    const r = gpa(list, earlier);
    const skipped = list.filter((x) => Number.isNaN(x.points) && x.credits > 0).length;
    const skip = skipped ? ` ${skipped} ${skipped === 1 ? 'course is' : 'courses are'} skipped: ${scale === '4' ? 'use a letter or points up to 4' : 'use points from 0 to 10'}.` : '';
    copy.disabled = !r;
    if (!r) { num.textContent = '-'; meta.textContent = `Add a grade and credits to at least one course.${skip}`; text = ''; return; }
    num.textContent = r.gpa.toFixed(2);
    text = r.gpa.toFixed(2);
    meta.textContent = `${earlier ? 'Cumulative GPA' : 'GPA'} out of ${scale === '4' ? '4.0' : '10'} over ${r.credits} credits (${r.qualityPoints} grade points).${skip}`;
    if (user) say(`GPA ${text}`);
  };
  const onInput = debounce(() => render(), 80);

  const addRow = (name = '', grade = '', credits = '') => {
    const nm = input({ type: 'text', value: name, placeholder: 'Course (optional)', autocomplete: 'off', 'aria-label': 'Course name' });
    const g = input({ type: 'text', value: grade, autocomplete: 'off', 'data-gpa-grade': '', 'aria-label': 'Grade' });
    const c = input({ type: 'text', inputmode: 'decimal', value: credits, autocomplete: 'off', 'data-gpa-credits': '', 'aria-label': 'Credits' });
    const x = h('button', { type: 'button', class: 'ev-gpa__x', 'aria-label': 'Remove this course' }, '×');
    const row = h('div', { class: 'ev-gpa__row' }, nm, g, c, x);
    [g, c].forEach((el) => el.addEventListener('input', onInput));
    x.addEventListener('click', () => { row.remove(); render(); });
    rows.append(row);
    placeholders();
    return g;
  };
  const placeholders = () => rows.querySelectorAll<HTMLInputElement>('[data-gpa-grade]').forEach((g) => { g.placeholder = scale === '4' ? 'A, B+ or 3.3' : 'e.g. 8'; });
  const sc = select([{ value: '4', label: '4.0 scale (letter grades)' }, { value: '10', label: '10 point scale' }], '4', (v) => { scale = v as Scale; placeholders(); render(); });
  sc.setAttribute('data-gpa-scale', '');
  const add = h('button', { type: 'button', class: 'btn btn--ghost' }, '+ Add a course');
  add.addEventListener('click', () => addRow().focus());

  addRow('Maths', 'A', '4'); addRow('Physics', 'B+', '3'); addRow('English', 'A-', '2');
  root.append(h('style', null, css), h('div', { class: 'ev-gpa' },
    h('section', { class: 'panel ev-gpa' },
      h('div', { class: 'ev-gpa__top' }, field('Grading scale', sc), add),
      h('div', { class: 'ev-gpa__row', 'aria-hidden': 'true' }, h('span', { class: 'ev-gpa__head' }, 'Course'), h('span', { class: 'ev-gpa__head' }, 'Grade'), h('span', { class: 'ev-gpa__head' }, 'Credits'), h('span', null)),
      rows),
    h('div', { class: 'ev-gpa__res' }, num, meta, copy),
    h('section', { class: 'panel' }, h('h2', { style: 'font-size:16px;margin-bottom:10px' }, 'Your GPA so far (optional)'),
      h('div', { class: 'ev-gpa__prev' }, field('GPA so far', prevG), field('Credits so far', prevC)))));
  [prevG, prevC].forEach((el) => el.addEventListener('input', onInput));
  render(false);
  void ctx;
}
