import { expose } from '../../kit/worker-side';
import { diffLines, diffWordsWithSpace, diffWords, diffChars, createTwoFilesPatch } from 'diff';
import { buildRows, sides, countChanges, type Change, type Row, type Seg, type DiffStats } from './logic';

export interface DiffInput { a: string; b: string; unit: 'lines' | 'words' | 'chars'; ignoreCase: boolean; ignoreWhitespace: boolean; nameA: string; nameB: string }
export interface DiffOutput { rows?: Row[]; segs?: [Seg[], Seg[]]; inline?: Seg[]; stats: DiffStats; patch: string; identical: boolean; timedOut?: boolean }

const TIMEOUT = 8000;

expose<DiffInput, DiffOutput>((inp) => {
  const { a, b, unit, ignoreCase, ignoreWhitespace } = inp;
  const patch = createTwoFilesPatch(inp.nameA, inp.nameB, a, b, '', '', { context: 3, ignoreWhitespace }) as string;
  let changes: Change[] | undefined;
  if (unit === 'lines') changes = diffLines(a, b, { ignoreCase, ignoreWhitespace, timeout: TIMEOUT } as never) as unknown as Change[] | undefined;
  else if (unit === 'words') changes = (ignoreWhitespace ? diffWords(a, b, { ignoreCase, timeout: TIMEOUT } as never) : diffWordsWithSpace(a, b, { ignoreCase, timeout: TIMEOUT } as never)) as unknown as Change[] | undefined;
  else changes = diffChars(a, b, { ignoreCase, timeout: TIMEOUT } as never) as unknown as Change[] | undefined;
  if (!changes) return { stats: { added: 0, removed: 0, same: 0 }, patch, identical: false, timedOut: true };
  const stats = countChanges(changes, unit);
  const identical = changes.every((c) => !c.added && !c.removed);
  if (unit === 'lines') {
    let budget = 4000;
    const intra = (x: string, y: string): [Seg[], Seg[]] => {
      if (budget-- <= 0 || x.length + y.length > 4000) return [[{ t: x, k: -1 }], [{ t: y, k: 1 }]];
      return sides(diffWordsWithSpace(x, y, { ignoreCase }) as Change[]);
    };
    return { rows: buildRows(changes, intra), stats, patch, identical };
  }
  const inline: Seg[] = changes.map((c) => ({ t: c.value, k: c.added ? 1 : c.removed ? -1 : 0 }));
  return { segs: sides(changes), inline, stats, patch, identical };
});
