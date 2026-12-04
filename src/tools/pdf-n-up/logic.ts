/** Sheet plans for n-up and booklet. Pure logic. */
import { nupGrid, nupSheets, bookletSides } from '../merge-pdf/shared/geometry';

export type Layout = '2' | '4' | '6' | '9' | 'booklet';

export interface Sheet { cells: number[] }

export function sheetPlan(layout: Layout, pageCount: number, sourceLandscape: boolean): { cols: number; rows: number; landscape: boolean; sheets: Sheet[] } {
  if (layout === 'booklet') {
    return { cols: 2, rows: 1, landscape: !sourceLandscape, sheets: bookletSides(pageCount).map((s) => ({ cells: [...s] })) };
  }
  const n = Number(layout);
  const g = nupGrid(n, sourceLandscape);
  return { ...g, sheets: nupSheets(pageCount, n).map((cells) => ({ cells })) };
}
