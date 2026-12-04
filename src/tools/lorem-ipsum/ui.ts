import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox, segmented, button, textarea, copyButton, announce, debounce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { downloadFile } from '../../kit/download';
import { textStyles, labelled } from '../word-counter/text-ui';
import { countWords } from '../word-counter/logic';
import { generate, seeded, type Unit } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  textStyles(root);
  let unit: Unit = 'paragraphs';
  let seed = 1;
  const count = input({ type: 'number', min: '1', max: '500', value: '3', inputmode: 'numeric' });
  const classic = checkbox('Start with "Lorem ipsum dolor sit amet"', true, () => paint());
  const html = checkbox('Wrap in HTML tags', false, () => paint());
  const out = textarea({ readonly: true, rows: 14 });
  const status = h('p', { class: 'tx__status', role: 'status' });
  const unitSeg = segmented('Generate', [{ value: 'paragraphs', label: 'Paragraphs' }, { value: 'sentences', label: 'Sentences' }, { value: 'words', label: 'Words' }, { value: 'items', label: 'List items' }], unit, (v) => { unit = v as Unit; paint(); });
  const paint = () => {
    out.value = generate({ unit, count: Number(count.value) || 1, startClassic: classic.input.checked, html: html.input.checked }, seeded(seed));
    const w = countWords(out.value.replace(/<[^>]+>/g, ' '));
    status.textContent = `${w.toLocaleString('en-US')} words, ${out.value.length.toLocaleString('en-US')} characters.`;
  };
  count.addEventListener('input', debounce(paint, 100));
  const again = button('Generate again', () => { seed = Math.floor(Math.random() * 2 ** 31); paint(); announce('New text generated.'); }, '', { class: 'btn--sm' });
  const example = button('Try an example', () => {
    unit = 'items'; count.value = '5'; html.input.checked = true; classic.input.checked = false;
    unitSeg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === 3)));
    paint(); announce('Example loaded: five list items as HTML.');
  }, 'ghost', { class: 'btn--sm' });
  root.append(
    h('div', { class: 'tx__opts' }, labelled('Generate', unitSeg), field('How many', count), classic, html),
    h('div', { class: 'tx__bar' }, again, example),
    field('Placeholder text', out),
    h('div', { class: 'tx__bar' }, copyButton(() => out.value), button('Download', () => downloadFile(makeFile(out.value, html.input.checked ? 'lorem-ipsum.html' : 'lorem-ipsum.txt')), 'ghost', { class: 'btn--sm' })),
    status,
  );
  void ctx;
  paint();
}
