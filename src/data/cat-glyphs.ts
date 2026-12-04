/**
 * Two-tone vector glyphs for the 12 sections, drawn on a 48 x 48 grid. Colours come from CSS (.cg-*) using the
 * section colour in --c, so they follow light and dark themes. Used wherever a section shows at 22 px or more;
 * smaller spots keep the line icons in data/icons.ts.
 */
import type { CategoryId } from '../tools/categories';

const S = 'class="cg-s"'; // section-colour stroke
const F = 'class="cg-f"'; // soft fill
const D = 'class="cg-d"'; // solid section colour
const W = 'class="cg-w"'; // white / surface

export const CAT_GLYPHS: Record<CategoryId, string> = {
  pdf: `<path ${F} d="M13 5h15l10 10v26a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z"/><path ${S} d="M13 5h15l10 10v26a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z"/><path ${S} d="M28 5v8a2 2 0 0 0 2 2h8"/><rect ${D} x="5" y="23" width="24" height="13" rx="4"/><path class="cg-wl" d="M10 29.5h14"/><path class="cg-s cg-o" d="M17 13h7M33 30h0"/>`,
  image: `<rect ${F} x="5" y="9" width="38" height="30" rx="7"/><rect ${S} x="5" y="9" width="38" height="30" rx="7"/><circle ${D} cx="33" cy="18.5" r="4"/><path ${D} d="M6 34l10.5-11a3 3 0 0 1 4.3 0L31 33.5"/><path class="cg-d cg-o" d="M24 30l5.2-5.3a3 3 0 0 1 4.3 0L42 33v1a5 5 0 0 1-5 5H24z"/>`,
  video: `<rect ${F} x="4" y="10" width="30" height="28" rx="7"/><rect ${S} x="4" y="10" width="30" height="28" rx="7"/><path ${D} d="M34 20.5l8.2-4.6A1.2 1.2 0 0 1 44 17v14a1.2 1.2 0 0 1-1.8 1.1L34 27.5z"/><path ${D} d="M15 18.6v10.8a1 1 0 0 0 1.5.86l8.6-5.4a1 1 0 0 0 0-1.72l-8.6-5.4a1 1 0 0 0-1.5.86z"/>`,
  audio: `<circle ${F} cx="24" cy="24" r="19"/><path ${S} d="M19 33V13.5l16-3.5v19"/><circle ${D} cx="15" cy="33" r="5"/><circle ${D} cx="31" cy="29" r="5"/><path ${S} d="M19 19l16-3.5"/>`,
  text: `<rect ${F} x="7" y="5" width="34" height="38" rx="7"/><rect ${S} x="7" y="5" width="34" height="38" rx="7"/><path class="cg-s cg-thick" d="M15 14h14M22 14v16"/><path class="cg-s cg-o" d="M15 36h18M32 24h3"/><rect ${D} x="30" y="13" width="6" height="6" rx="2"/>`,
  ai: `<circle ${F} cx="24" cy="24" r="19"/><path ${D} d="M21 9.5c.9 6.9 3.6 9.6 10.5 10.5-6.9.9-9.6 3.6-10.5 10.5-.9-6.9-3.6-9.6-10.5-10.5 6.9-.9 9.6-3.6 10.5-10.5z"/><path ${S} d="M34 27c.5 3.6 1.9 5 5.5 5.5-3.6.5-5 1.9-5.5 5.5-.5-3.6-1.9-5-5.5-5.5 3.6-.5 5-1.9 5.5-5.5z"/><circle ${D} cx="36" cy="12" r="2.2"/>`,
  dev: `<rect ${F} x="4" y="8" width="40" height="32" rx="7"/><rect ${S} x="4" y="8" width="40" height="32" rx="7"/><path ${S} d="M4 16h40"/><circle ${D} cx="10" cy="12" r="1.6"/><circle class="cg-d cg-o" cx="15" cy="12" r="1.6"/><path class="cg-s cg-thick" d="M18 23l-5 4.5 5 4.5M30 23l5 4.5-5 4.5"/><path ${D} d="M26.4 21.5l-4.8 12" style="stroke-width:3;stroke:var(--c);stroke-linecap:round"/>`,
  security: `<path ${F} d="M24 4l16 6v12c0 10-7 17.5-16 21C15 39.5 8 32 8 22V10z"/><path ${S} d="M24 4l16 6v12c0 10-7 17.5-16 21C15 39.5 8 32 8 22V10z"/><circle ${D} cx="24" cy="23" r="9"/><path class="cg-wl cg-thick" d="M19.8 23.2l3 3 5.6-6"/>`,
  social: `<path ${F} d="M10 7h28a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H22l-9 7v-7h-3a6 6 0 0 1-6-6V13a6 6 0 0 1 6-6z"/><path ${S} d="M10 7h28a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H22l-9 7v-7h-3a6 6 0 0 1-6-6V13a6 6 0 0 1 6-6z"/><path ${D} d="M24 29s-8-4.6-8-10a4.2 4.2 0 0 1 8-1.9 4.2 4.2 0 0 1 8 1.9c0 5.4-8 10-8 10z"/>`,
  everyday: `<rect ${F} x="6" y="8" width="36" height="34" rx="7"/><rect ${S} x="6" y="8" width="36" height="34" rx="7"/><path ${D} d="M6 15a7 7 0 0 1 7-7h22a7 7 0 0 1 7 7v4H6z"/><path ${S} d="M15 4v8M33 4v8"/><rect ${D} x="12" y="25" width="6" height="5" rx="1.5"/><rect class="cg-d cg-o" x="21" y="25" width="6" height="5" rx="1.5"/><rect class="cg-d cg-o" x="30" y="25" width="6" height="5" rx="1.5"/><rect class="cg-d cg-o" x="12" y="33" width="6" height="5" rx="1.5"/><rect class="cg-d cg-o" x="21" y="33" width="6" height="5" rx="1.5"/>`,
  mac: `<rect ${F} x="8" y="8" width="32" height="23" rx="4"/><rect ${S} x="8" y="8" width="32" height="23" rx="4"/><path ${D} d="M3 34h42l-2.4 4.2A3 3 0 0 1 40 40H8a3 3 0 0 1-2.6-1.8z"/><path class="cg-s cg-o" d="M14 15h12M14 20h18M14 25h8"/>`,
  receipts: `<path ${F} d="M11 4h26v40l-4.3-3-4.4 3-4.3-3-4.3 3-4.4-3L11 44z"/><path ${S} d="M11 4h26v40l-4.3-3-4.4 3-4.3-3-4.3 3-4.4-3L11 44z"/><path class="cg-s cg-o" d="M17 12h14M17 18h10M17 24h12"/><circle ${D} cx="31" cy="32" r="6"/><path class="cg-wl" d="M31 29v6M29 31h3.2a1.2 1.2 0 0 1 0 2.4H30"/>`,
};

/** Inline SVG for a section glyph. Decorative: the name always sits next to it. */
export function catGlyph(id: CategoryId, size = 32): string {
  return `<svg class="cg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${CAT_GLYPHS[id]}</svg>`;
}
