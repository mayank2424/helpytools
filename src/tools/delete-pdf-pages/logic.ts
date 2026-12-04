/** Which pages stay after deleting some. Pure logic. */
export function keptPages(total: number, remove: number[]): number[] {
  const gone = new Set(remove);
  return Array.from({ length: total }, (_, i) => i + 1).filter((p) => !gone.has(p));
}
