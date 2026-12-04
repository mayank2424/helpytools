/**
 * Chains: a recipe is an ordered list of tool slugs in the URL, e.g. /chain?steps=heic-to-jpg,resize-image,zip-files
 * The recipe holds steps only, never files. Each tool page reads its position from ?chain=<steps>&step=<n>.
 */
export interface ChainState { steps: string[]; index: number }

const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;

export function parseSteps(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw.split(',').map((s) => s.trim().toLowerCase()).filter((s) => SLUG.test(s)).slice(0, 12);
}

export function readChain(search: string): ChainState | null {
  const p = new URLSearchParams(search);
  const steps = parseSteps(p.get('chain'));
  if (!steps.length) return null;
  const index = Math.max(0, Math.min(steps.length - 1, Number(p.get('step') || '0') || 0));
  return { steps, index };
}

export function stepUrl(steps: string[], index: number): string {
  return `/${steps[index]}?chain=${steps.join(',')}&step=${index}`;
}

export function recipeUrl(steps: string[], origin = ''): string {
  return `${origin}/chain?steps=${steps.join(',')}`;
}

/** Can tool B take what tool A outputs? */
export function compatible(outputs: string[] | undefined, accepts: string[] | undefined): boolean {
  if (!outputs?.length || !accepts?.length) return false;
  return outputs.some((o) => accepts.some((a) => a === o || (a.endsWith('/*') && o.startsWith(a.slice(0, -1)))));
}
