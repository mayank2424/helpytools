import type { ToolContext } from '../../kit/types';
import { field, input, checkbox, select } from '../../kit/dom';
import { liveTool, opts } from '../word-counter/text-ui';
import { slugify } from './logic';

const SAMPLE = `10 Tips for Better Sleep & More Energy
Café Crème: A Barista's Guide
Über die Brücke gehen
Как приготовить борщ
The Quick Guide to Writing Clean URLs in 2026`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const re = () => tool.refresh();
  const sep = select([{ value: '-', label: 'Hyphen (-)' }, { value: '_', label: 'Underscore (_)' }, { value: '.', label: 'Dot (.)' }], '-', re);
  const max = input({ type: 'number', min: '0', max: '500', value: '0', inputmode: 'numeric' });
  max.addEventListener('input', re);
  const lower = checkbox('Lower case', true, re);
  const translit = checkbox('Transliterate to Latin letters', true, re);
  const stop = checkbox('Drop small words (the, of, and)', false, re);
  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    inputLabel: 'Titles, one per line',
    placeholder: 'Type or paste titles, one per line.',
    outputLabel: 'Slugs',
    options: opts(field('Separator', sep), field('Maximum length (0 for none)', max), lower, translit, stop),
    downloadName: () => 'slugs.txt',
    compute(text) {
      const o = { separator: sep.value, maxLength: Number(max.value) || 0, lowercase: lower.input.checked, transliterate: translit.input.checked, removeStopWords: stop.input.checked };
      const lines = text.split(/\r?\n/);
      const out = lines.map((l) => (l.trim() ? slugify(l, o) : ''));
      const n = out.filter(Boolean).length;
      return { output: out.join('\n').replace(/\n+$/, ''), status: n ? `${n} ${n === 1 ? 'slug' : 'slugs'}.` : '' };
    },
  });
}
