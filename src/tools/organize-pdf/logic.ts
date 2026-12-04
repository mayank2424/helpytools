/** Summary of an organized page list. Pure logic. */
export interface OrgItem { page: number; rotation: number }

export function describeChanges(items: OrgItem[], originalCount: number): { moved: number; rotated: number; blanks: number; removed: number; duplicates: number } {
  const used = items.filter((i) => i.page > 0).map((i) => i.page);
  const unique = new Set(used);
  let moved = 0;
  let seen = 0;
  for (const it of items) {
    if (it.page <= 0) continue;
    seen++;
    if (it.page !== seen) moved++;
  }
  return {
    moved,
    rotated: items.filter((i) => i.rotation % 360 !== 0).length,
    blanks: items.filter((i) => i.page <= 0).length,
    removed: originalCount - unique.size,
    duplicates: used.length - unique.size,
  };
}
