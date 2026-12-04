/** Dice notation: groups like 2d6, d20, d% (d100) and dF (Fudge dice), plus or minus whole numbers. */
import { randomInt, cryptoUint32, type Uint32Source } from '../random-picker/logic';

export type Term =
  | { kind: 'dice'; sign: 1 | -1; count: number; sides: number | 'F'; label: string }
  | { kind: 'const'; sign: 1 | -1; value: number };

export const LIMITS = { count: 100, totalDice: 500, sides: 1000, constant: 1_000_000 };

export const NOTATION_HELP = 'Use dice notation like 2d6+1, d20, 3d8-2 or 4dF.';

/** Parse "2d6+1d4-1". Throws an Error with a plain sentence when the notation is wrong. */
export function parseNotation(input: string): Term[] {
  const src = input.trim().replace(/\s*([+-])\s*/g, '$1').toLowerCase();
  if (!src) throw new Error(NOTATION_HELP);
  if (/\s/.test(src)) throw new Error(`${NOTATION_HELP} Could not read "${input.trim()}".`);
  const re = /([+-]?)(?:(\d*)d(\d+|%|f)|(\d+))/gy;
  const terms: Term[] = [];
  let pos = 0, dice = 0;
  while (pos < src.length) {
    re.lastIndex = pos;
    const m = re.exec(src);
    if (!m || m[0] === '' || (terms.length && !m[1])) throw new Error(`${NOTATION_HELP} Could not read "${input.trim()}".`);
    pos = re.lastIndex;
    const sign = m[1] === '-' ? -1 : 1;
    if (m[4] !== undefined) {
      const value = Number(m[4]);
      if (value > LIMITS.constant) throw new Error(`Keep added numbers at or below ${LIMITS.constant.toLocaleString('en-US')}.`);
      terms.push({ kind: 'const', sign, value });
      continue;
    }
    const count = m[2] === '' ? 1 : Number(m[2]);
    if (count < 1) throw new Error('Roll at least 1 die in each group.');
    if (count > LIMITS.count) throw new Error(`Roll at most ${LIMITS.count} dice in one group.`);
    dice += count;
    if (dice > LIMITS.totalDice) throw new Error(`Roll at most ${LIMITS.totalDice} dice at once.`);
    let sides: number | 'F';
    if (m[3] === '%') sides = 100;
    else if (m[3] === 'f') sides = 'F';
    else {
      sides = Number(m[3]);
      if (sides < 2) throw new Error('A die needs at least 2 sides.');
      if (sides > LIMITS.sides) throw new Error(`Dice can have at most ${LIMITS.sides} sides.`);
    }
    terms.push({ kind: 'dice', sign, count, sides, label: `${count}d${sides === 'F' ? 'F' : m[3] === '%' ? '%' : sides}` });
  }
  if (!terms.some((t) => t.kind === 'dice')) throw new Error(`${NOTATION_HELP} Add at least one die.`);
  return terms;
}

/** Normalised notation, e.g. " 2D6 + 1 " -> "2d6+1". */
export function formatNotation(terms: Term[]): string {
  return terms.map((t, i) => {
    const sign = t.sign < 0 ? '-' : i ? '+' : '';
    return sign + (t.kind === 'const' ? String(t.value) : t.label);
  }).join('');
}

/** Smallest and largest possible totals and the average. */
export function bounds(terms: Term[]): { min: number; max: number; mean: number } {
  let min = 0, max = 0, mean = 0;
  for (const t of terms) {
    if (t.kind === 'const') { min += t.sign * t.value; max += t.sign * t.value; mean += t.sign * t.value; continue; }
    const lo = t.sides === 'F' ? -t.count : t.count;
    const hi = t.sides === 'F' ? t.count : t.count * t.sides;
    const avg = t.sides === 'F' ? 0 : (t.count * (t.sides + 1)) / 2;
    if (t.sign > 0) { min += lo; max += hi; } else { min -= hi; max -= lo; }
    mean += t.sign * avg;
  }
  return { min, max, mean };
}

export interface RollGroup { label: string; sign: 1 | -1; rolls: number[]; subtotal: number }
export interface RollResult { notation: string; groups: RollGroup[]; constant: number; total: number }

/** Roll the dice. Each die uses an unbiased random integer. */
export function roll(terms: Term[], source: Uint32Source = cryptoUint32): RollResult {
  const groups: RollGroup[] = [];
  let constant = 0;
  for (const t of terms) {
    if (t.kind === 'const') { constant += t.sign * t.value; continue; }
    const rolls = Array.from({ length: t.count }, () => (t.sides === 'F' ? randomInt(3, source) - 1 : randomInt(t.sides as number, source) + 1));
    groups.push({ label: t.label, sign: t.sign, rolls, subtotal: rolls.reduce((a, b) => a + b, 0) });
  }
  const total = groups.reduce((a, g) => a + g.sign * g.subtotal, 0) + constant;
  return { notation: formatNotation(terms), groups, constant, total };
}

/** "2d6 [3, 5] + 1 = 9" style breakdown. Fudge dice show as +, blank and -. */
export function describeRoll(r: RollResult): string {
  const parts = r.groups.map((g, i) => {
    const faces = g.label.endsWith('F') ? g.rolls.map((v) => (v > 0 ? '+' : v < 0 ? '-' : '0')) : g.rolls;
    return `${i === 0 ? (g.sign < 0 ? '-' : '') : g.sign < 0 ? '- ' : '+ '}${g.label} [${faces.join(', ')}]`;
  });
  if (r.constant) parts.push(`${r.constant < 0 ? '-' : '+'} ${Math.abs(r.constant)}`);
  return `${parts.join(' ')} = ${r.total}`;
}

export function flipCoin(source: Uint32Source = cryptoUint32): 'Heads' | 'Tails' {
  return randomInt(2, source) === 0 ? 'Heads' : 'Tails';
}
