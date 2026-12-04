/** Plex font files (WOFF, which fontkit can subset) bundled by Vite and served from HelpyTools's own origin. */
import R_latin from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff?url';
import R_latin_ext from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-ext-400-normal.woff?url';
import R_cyrillic from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-cyrillic-400-normal.woff?url';
import R_cyrillic_ext from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-cyrillic-ext-400-normal.woff?url';
import R_greek from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-greek-400-normal.woff?url';
import R_vietnamese from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-vietnamese-400-normal.woff?url';
import B_latin from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff?url';
import B_latin_ext from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-ext-700-normal.woff?url';
import B_cyrillic from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-cyrillic-700-normal.woff?url';
import B_cyrillic_ext from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-cyrillic-ext-700-normal.woff?url';
import B_greek from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-greek-700-normal.woff?url';
import B_vietnamese from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-vietnamese-700-normal.woff?url';
import I_latin from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-italic.woff?url';
import I_latin_ext from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-ext-400-italic.woff?url';
import I_cyrillic from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-cyrillic-400-italic.woff?url';
import I_cyrillic_ext from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-cyrillic-ext-400-italic.woff?url';
import I_greek from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-greek-400-italic.woff?url';
import I_vietnamese from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-vietnamese-400-italic.woff?url';
import BI_latin from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-italic.woff?url';
import BI_latin_ext from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-ext-700-italic.woff?url';
import BI_cyrillic from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-cyrillic-700-italic.woff?url';
import BI_cyrillic_ext from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-cyrillic-ext-700-italic.woff?url';
import BI_greek from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-greek-700-italic.woff?url';
import BI_vietnamese from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-vietnamese-700-italic.woff?url';
import M_latin from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?url';
import M_latin_ext from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-400-normal.woff?url';
import M_cyrillic from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-cyrillic-400-normal.woff?url';
import M_cyrillic_ext from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-cyrillic-ext-400-normal.woff?url';
import M_vietnamese from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-vietnamese-400-normal.woff?url';
import MB_latin from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-700-normal.woff?url';
import MB_latin_ext from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-700-normal.woff?url';
import MB_cyrillic from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-cyrillic-700-normal.woff?url';
import MB_cyrillic_ext from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-cyrillic-ext-700-normal.woff?url';
import MB_vietnamese from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-vietnamese-700-normal.woff?url';

export type FaceKey = 'R' | 'B' | 'I' | 'BI' | 'M' | 'MB';
export type Subset = 'latin' | 'latin-ext' | 'cyrillic' | 'cyrillic-ext' | 'greek' | 'vietnamese';

export const FONT_URLS: Record<FaceKey, [Subset, string][]> = {
  R: [['latin', R_latin], ['latin-ext', R_latin_ext], ['cyrillic', R_cyrillic], ['cyrillic-ext', R_cyrillic_ext], ['greek', R_greek], ['vietnamese', R_vietnamese]],
  B: [['latin', B_latin], ['latin-ext', B_latin_ext], ['cyrillic', B_cyrillic], ['cyrillic-ext', B_cyrillic_ext], ['greek', B_greek], ['vietnamese', B_vietnamese]],
  I: [['latin', I_latin], ['latin-ext', I_latin_ext], ['cyrillic', I_cyrillic], ['cyrillic-ext', I_cyrillic_ext], ['greek', I_greek], ['vietnamese', I_vietnamese]],
  BI: [['latin', BI_latin], ['latin-ext', BI_latin_ext], ['cyrillic', BI_cyrillic], ['cyrillic-ext', BI_cyrillic_ext], ['greek', BI_greek], ['vietnamese', BI_vietnamese]],
  M: [['latin', M_latin], ['latin-ext', M_latin_ext], ['cyrillic', M_cyrillic], ['cyrillic-ext', M_cyrillic_ext], ['vietnamese', M_vietnamese]],
  MB: [['latin', MB_latin], ['latin-ext', MB_latin_ext], ['cyrillic', MB_cyrillic], ['cyrillic-ext', MB_cyrillic_ext], ['vietnamese', MB_vietnamese]],
};
