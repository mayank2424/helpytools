/** Plain-sentence messages shared by the PDF tools (page and worker side). */

export const msg = {
  notPdf: (name: string) => `${name} is not a PDF. This tool opens .pdf files.`,
  corrupt: (name: string) => `${name} could not be read as a PDF. It may be damaged, or it may not really be a PDF.`,
  locked: (name: string) => `${name} is password protected. Remove the password first with Unlock PDF, then try again here.`,
  empty: (name: string) => `${name} has no pages.`,
  wrongPassword: 'That password is not right for this PDF. Check it and try again.',
};

/** Error carrying a kind so the UI can react (for example, ask for a password). */
export class PdfError extends Error {
  constructor(public kind: 'password' | 'corrupt' | 'empty', message: string) { super(message); this.name = 'PdfError'; }
}

export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Cheap check of the first bytes: real PDFs start with %PDF within the first 1 KB. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 1024)));
  return head.includes('%PDF-');
}
