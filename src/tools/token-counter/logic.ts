/** Token counter logic (no DOM). */
export { groupPieces, estimate, countWords, countChars, countLines, num, type Piece } from './tokens';

/** Show a piece with visible whitespace markers for the coloured view. */
export function showPiece(text: string): string {
  return text.replace(/\n/g, '↵\n').replace(/\t/g, '→');
}
