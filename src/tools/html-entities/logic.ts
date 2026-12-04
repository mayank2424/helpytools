/**
 * HTML entities: encode and decode. The named table is the HTML 4 set (253 names), which every
 * HTML5 parser also understands; decoding falls back to numeric references for everything else.
 */

const LATIN1 = 'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'.split(' ');
const GREEK_UP = 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho _ Sigma Tau Upsilon Phi Chi Psi Omega'.split(' ');
const GREEK_LO = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigmaf sigma tau upsilon phi chi psi omega'.split(' ');
const OTHER: [string, number][] = [
  ['quot', 34], ['amp', 38], ['apos', 39], ['lt', 60], ['gt', 62], ['OElig', 338], ['oelig', 339], ['Scaron', 352], ['scaron', 353], ['Yuml', 376],
  ['fnof', 402], ['circ', 710], ['tilde', 732], ['thetasym', 977], ['upsih', 978], ['piv', 982],
  ['ensp', 8194], ['emsp', 8195], ['thinsp', 8201], ['zwnj', 8204], ['zwj', 8205], ['lrm', 8206], ['rlm', 8207], ['ndash', 8211], ['mdash', 8212],
  ['lsquo', 8216], ['rsquo', 8217], ['sbquo', 8218], ['ldquo', 8220], ['rdquo', 8221], ['bdquo', 8222], ['dagger', 8224], ['Dagger', 8225],
  ['bull', 8226], ['hellip', 8230], ['permil', 8240], ['prime', 8242], ['Prime', 8243], ['lsaquo', 8249], ['rsaquo', 8250], ['oline', 8254],
  ['frasl', 8260], ['euro', 8364], ['image', 8465], ['weierp', 8472], ['real', 8476], ['trade', 8482], ['alefsym', 8501],
  ['larr', 8592], ['uarr', 8593], ['rarr', 8594], ['darr', 8595], ['harr', 8596], ['crarr', 8629], ['lArr', 8656], ['uArr', 8657], ['rArr', 8658], ['dArr', 8659], ['hArr', 8660],
  ['forall', 8704], ['part', 8706], ['exist', 8707], ['empty', 8709], ['nabla', 8711], ['isin', 8712], ['notin', 8713], ['ni', 8715], ['prod', 8719],
  ['sum', 8721], ['minus', 8722], ['lowast', 8727], ['radic', 8730], ['prop', 8733], ['infin', 8734], ['ang', 8736], ['and', 8743], ['or', 8744],
  ['cap', 8745], ['cup', 8746], ['int', 8747], ['there4', 8756], ['sim', 8764], ['cong', 8773], ['asymp', 8776], ['ne', 8800], ['equiv', 8801],
  ['le', 8804], ['ge', 8805], ['sub', 8834], ['sup', 8835], ['nsub', 8836], ['sube', 8838], ['supe', 8839], ['oplus', 8853], ['otimes', 8855],
  ['perp', 8869], ['sdot', 8901], ['lceil', 8968], ['rceil', 8969], ['lfloor', 8970], ['rfloor', 8971], ['lang', 10216], ['rang', 10217],
  ['loz', 9674], ['spades', 9824], ['clubs', 9827], ['hearts', 9829], ['diams', 9830],
];

export const NAMED: Map<string, number> = new Map();
LATIN1.forEach((n, i) => NAMED.set(n, 160 + i));
GREEK_UP.forEach((n, i) => { if (n !== '_') NAMED.set(n, 913 + i); });
GREEK_LO.forEach((n, i) => NAMED.set(n, 945 + i));
for (const [n, c] of OTHER) NAMED.set(n, c);

const BY_CODE = new Map<number, string>();
for (const [n, c] of NAMED) if (!BY_CODE.has(c)) BY_CODE.set(c, n);

export type Style = 'named' | 'decimal' | 'hex';

export interface EncodeOptions {
  /** Also encode every character outside ASCII. */
  nonAscii: boolean;
  /** How to write characters that are encoded beyond the essential five. */
  style: Style;
}

const ESSENTIAL: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function encode(text: string, opts: EncodeOptions = { nonAscii: false, style: 'named' }): string {
  let out = '';
  for (const ch of text) {
    if (ESSENTIAL[ch]) { out += ESSENTIAL[ch]; continue; }
    const cp = ch.codePointAt(0)!;
    if (opts.nonAscii && cp > 126) {
      const name = opts.style === 'named' ? BY_CODE.get(cp) : undefined;
      out += name ? `&${name};` : opts.style === 'decimal' ? `&#${cp};` : `&#x${cp.toString(16).toUpperCase()};`;
    } else out += ch;
  }
  return out;
}

export interface DecodeResult { text: string; unknown: string[] }

export function decode(text: string): DecodeResult {
  const unknown = new Set<string>();
  const out = text.replace(/&(#[0-9]+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);/g, (m, body: string) => {
    if (body[0] === '#') {
      const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(cp) || cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return '�';
      return String.fromCodePoint(cp);
    }
    const c = NAMED.get(body);
    if (c === undefined) { unknown.add(m); return m; }
    return String.fromCodePoint(c);
  });
  return { text: out, unknown: [...unknown] };
}
