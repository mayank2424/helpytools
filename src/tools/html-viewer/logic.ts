/** HTML viewer helpers: make any snippet preview like a page, and count its elements. */

/** A fragment gets a minimal page around it (charset, viewport, readable default font); a full document is kept as is. */
export function wrapForPreview(html: string): string {
  if (/<html[\s>]/i.test(html) || /^\s*<!doctype/i.test(html)) return html;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:system-ui,sans-serif;line-height:1.5;margin:16px}</style></head><body>${html}</body></html>`;
}

/** Opening tags only: not closing tags, comments or the doctype. */
export function countTags(html: string): number {
  return (html.replace(/<!--[\s\S]*?-->/g, '').match(/<[a-zA-Z][^>]*>/g) || []).length;
}
