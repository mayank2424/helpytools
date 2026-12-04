/** Header and footer templates. Pure logic. */
export interface TokenVars { page: number; total: number; date: string; file: string; title: string }

export function fillTokens(template: string, v: TokenVars): string {
  return template.replace(/\{(page|total|date|file|title)\}/gi, (_, k: string) => String(v[k.toLowerCase() as keyof TokenVars] ?? ''));
}

/** YYYY-MM-DD in local time. */
export function isoDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const SLOTS = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'] as const;
export type Slot = typeof SLOTS[number];
