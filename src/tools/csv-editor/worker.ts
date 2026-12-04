import { expose } from '../../kit/worker-side';
import { parseCsv, detectDelimiter, normalize } from './logic';

export interface ParseIn { text: string; delimiter: string | 'auto' }
export interface ParseOut { rows: string[][]; delimiter: string }

expose<ParseIn, ParseOut>(({ text, delimiter }, progress) => {
  progress(0.1, 'Reading');
  const d = delimiter === 'auto' ? detectDelimiter(text) : delimiter;
  const rows = normalize(parseCsv(text, d));
  progress(1);
  return { rows, delimiter: d };
});
