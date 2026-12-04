/**
 * Card art: a small vector scene for every tool, built from what the tool does (its verb) and the files it takes.
 * Drawn on a 240 x 100 grid in HelpyTools's ink-and-paper style; colours come from CSS classes (.a-*) so it follows
 * the theme. Server-side only: returns SVG markup.
 */
import type { ToolMeta } from '../kit/types';
import { ICONS, type IconName } from './icons';

type Motif = 'lock' | 'redact' | 'sliders' | 'mosaic' | 'rec' | 'upscale' | 'caption' | 'icons' | 'convert' | 'compress' | 'merge' | 'split' | 'trim' | 'crop' | 'erase' | 'sign' | 'grid' | 'keypad' | 'clock' | 'compare' | 'swatch' | 'receipt' | 'wave' | 'chart' | 'code' | 'text' | 'glyph';

const ABBR: Record<string, string> = {
  images: 'IMG', image: 'IMG', markdown: 'MD', typescript: 'TS', word: 'DOCX', video: 'MP4', audio: 'MP3', text: 'TXT', base64: 'B64',
  speech: 'VOICE', words: 'ABC', fetch: 'JS', jpeg: 'JPG', spreadsheet: 'XLSX', html: 'HTML', json: 'JSON',
};
const label = (w: string) => (ABBR[w] || w).toUpperCase().slice(0, 5);

/** The two format labels of an "a-to-b" tool, e.g. heic-to-jpg → HEIC, JPG. */
export function convertLabels(slug: string): [string, string] | null {
  const m = /^(?:.*-)?([a-z0-9]+)-to-([a-z0-9]+)(?:-.*)?$/.exec(slug);
  return m ? [label(m[1]), label(m[2])] : null;
}

/** A short format label for the tool's input: first concrete extension, else a mime subtype, else the category. */
export function formatLabel(t: Pick<ToolMeta, 'accepts' | 'category'>): string {
  const a = t.accepts || [];
  const ext = a.find((x) => x.startsWith('.'));
  if (ext) return label(ext.slice(1));
  const mime = a.find((x) => !x.endsWith('/*'));
  if (mime) return label(mime.split('/')[1].replace(/^x-/, '').split(/[.+]/).pop() || 'FILE');
  return ({ pdf: 'PDF', image: 'IMG', video: 'MP4', audio: 'MP3', text: 'TXT', dev: 'CODE', ai: 'AI', security: 'SEC', social: 'POST', everyday: 'DAY', mac: 'MAC', receipts: 'RCT' } as Record<string, string>)[t.category] || 'FILE';
}

const RULES: [RegExp, Motif][] = [
  [/curl-to|number-to-words|text-to-speech/, 'glyph'],
  [/add-days-to-date/, 'keypad'],
  [/protect-pdf|unlock-pdf/, 'lock'],
  [/redact/, 'redact'],
  [/image-editor/, 'sliders'],
  [/collage|sprite|blur-image|gif-maker/, 'mosaic'],
  [/screen-recorder|webcam-recorder/, 'rec'],
  [/upscale/, 'upscale'],
  [/auto-captions|transcribe/, 'caption'],
  [/remove-background/, 'erase'],
  [/ocr-pdf|image-to-text/, 'text'],
  [/grayscale/, 'swatch'],
  [/screenshot-framer/, 'crop'],
  [/add-text-to-image/, 'sign'],
  [/merge-videos/, 'merge'],
  [/git-year/, 'chart'],
  [/meeting-cost/, 'clock'],
  [/burn-subtitles/, 'caption'],
  // AI and agents, privacy and security, social media.
  [/token-counter|post-length/, 'chart'],
  [/llm-cost/, 'keypad'],
  [/context-packer/, 'merge'],
  [/text-chunker|thread-splitter|carousel-splitter/, 'split'],
  [/prompt|agents-md|agent-rules|claude-code-settings|mcp-config|tool-schema|openapi-to-tools|llms-txt|ai-crawler|json-schema|jsonl|chat-export/, 'code'],
  [/encryption|bcrypt|key-pair|totp|passphrase|password-strength/, 'lock'],
  [/secret-scanner|privacy-check/, 'redact'],
  [/email-header|link-preview/, 'text'],
  [/social-image-sizes|og-image|thumbnail-maker|profile-picture/, 'crop'],
  [/unicode-text|hashtag|caption-formatter|emoji/, 'glyph'],
  [/-to-|^convert-|converter$/, 'convert'],
  [/favicon|app-icon/, 'icons'],
  [/compress|minif|optimi[sz]/, 'compress'],
  [/merge|n-up|^zip-files/, 'merge'],
  [/split|extract-pdf|unzip|rar|frame-grabber|extract-audio/, 'split'],
  [/trim|ringtone|fade|reverse|speed|volume/, 'trim'],
  [/crop|resize|rotate|organize/, 'crop'],
  [/remove|delete|mute|clean|duplicate|strip/, 'erase'],
  [/sign|fill|watermark|header|page-numbers|subtitles|metadata/, 'sign'],
  [/qr|password|uuid|random|dice|spin|lorem|slug-gen|vcard|calendar-event|launchd/, 'grid'],
  [/calculat|percentage|tip-|loan|discount|^age-|date|days|roman|number|base-conv|chmod|cidr/, 'keypad'],
  [/timer|stopwatch|pomodoro|clock|time-zone|meeting-planner|timestamp|cron|metronome/, 'clock'],
  [/diff|compare/, 'compare'],
  [/colou?r|palette|gradient|contrast|shadow/, 'swatch'],
  [/receipt|invoice|subscriptions|statement|year/, 'receipt'],
  [/spectrum|waveform|tuner|bpm|tone|noise|recorder|mic|audio-output|voice/, 'wave'],
  [/size|space|usage|diskdebt|models|folder/, 'chart'],
];

export function motifFor(t: Pick<ToolMeta, 'slug' | 'category'>): Motif {
  for (const [re, m] of RULES) if (re.test(t.slug)) return m;
  if (t.category === 'dev') return 'code';
  if (t.category === 'text') return 'text';
  return 'glyph';
}

/** For "convert-x" tools: two different formats it handles, e.g. JPG → PNG. */
const PAIRS: Record<string, [string, string]> = {
  'currency-converter': ['USD', 'EUR'], 'unit-converter': ['5 FT', 'CM'], 'color-converter': ['HEX', 'RGB'], 'number-base-converter': ['DEC', 'HEX'],
  'time-zone-converter': ['9 AM', '6 PM'], 'case-converter': ['abc', 'ABC'], 'json-converter': ['JSON', 'TOML'], 'spreadsheet-converter': ['ODS', 'XLSX'],
  'area-converter': ['M²', 'FT²'], 'cooking-converter': ['CUP', 'ML'], 'data-size-converter': ['MB', 'GB'], 'energy-converter': ['KCAL', 'KJ'],
  'length-converter': ['KM', 'MI'], 'pressure-converter': ['PSI', 'BAR'], 'speed-converter': ['MPH', 'KM/H'], 'temperature-converter': ['°C', '°F'],
  'volume-converter': ['L', 'GAL'], 'weight-converter': ['KG', 'LB'], 'timestamp-converter': ['UNIX', 'DATE'], 'convert-audio': ['OGG', 'FLAC'], 'convert-image': ['BMP', 'AVIF'],
};

/**
 * A short word that tells tools apart when they share a motif, so no two cards show the same picture
 * (tests/unit/art-unique.test.ts keeps it that way). Text tools show it as sample text, code tools as the
 * file tag, everything else as a small sticker in the corner.
 */
const SUBJECT: Record<string, string> = {
  // lock, sign, icons, mosaic, erase
  'totp-generator': '2FA', 'file-encryption': 'FILE', 'text-encryption': 'TEXT', 'passphrase-generator': 'WORDS', 'password-strength': 'STRONG?',
  'add-page-numbers': '1 2 3', 'fill-pdf-form': 'FORM', 'pdf-header-footer': 'HEADER', 'pdf-metadata': 'META', 'sign-pdf': 'SIGN', 'watermark-pdf': 'DRAFT',
  'add-text-to-image': 'Aa', 'x-header': 'X', 'app-icon-generator': 'APP', 'favicon-generator': 'ICO', 'blur-image': 'BLUR', 'gif-maker': 'GIF',
  'clean-ai-text': 'AI', 'remove-duplicate-lines': 'DUPES',
  // sound and captions
  'audio-spectrum': 'Hz', 'noise-generator': 'NOISE', 'online-tuner': 'A 440', 'wrong-audio-output': 'L R',
  'auto-captions': 'CC', 'burn-subtitles': 'SRT', 'transcribe-audio': 'TXT',
  'change-audio-speed': '1.5×', 'fade-audio': 'FADE', 'ringtone-for-iphone': 'M4R', 'ringtone-maker': 'RING', 'trim-audio': 'TRIM',
  'change-video-speed': '2×', 'trim-video': 'TRIM',
  // code
  base64: 'B64', 'checksum-verifier': 'CHECK', 'hash-generator': 'SHA256', 'html-entities': '&amp;', 'json-escape': 'ESC', 'json-unescape': 'UNESC',
  'jwt-decoder': 'JWT', 'meta-tag-preview': 'META', 'pin-generator': 'PIN', 'regex-tester': '.*', 'semver-checker': '1.2.3', 'string-escape': 'STR',
  'url-encoder': '%20', 'user-agent-parser': 'UA', 'code-formatter': 'CODE', 'css-formatter': 'CSS', 'html-formatter': 'HTML', 'html-viewer': '</> LIVE', 'type-scale': 'Aa 1.25', 'csv-chart': 'rows to chart', 'sample-data-generator': 'ROWS x10', 'barcode-generator': '||| 128', 'utm-builder': '?utm=', 'aspect-ratio-calculator': '16:9', 'csv-studio': 'filter, sort, count', 'csv-merge': 'a.csv + b.csv', 'csv-split': '1 | 2 | 3', 'csv-to-sql': 'INSERT INTO', 'json-diff': '{ } ≠', 'code-to-image': '</> PNG', 'timecode-calculator': '01:00:00', 'thread-splitter': '1/5', 'javascript-formatter': 'JS',
  'markdown-formatter': 'MD', 'scss-formatter': 'SCSS', 'typescript-formatter': 'TS', 'yaml-formatter': 'YAML', 'json-formatter': 'JSON', 'json-sort-keys': 'A→Z',
  // glyph
  'browser-mockup': 'WWW', 'macos-window': 'WINDOW', 'claude-md-checker': 'CLAUDE', 'skill-md-validator': 'SKILL', 'curl-to-fetch': 'FETCH', 'curl-to-python': 'PY',
  'exif-viewer': 'EXIF', 'flip-image': 'FLIP', 'invert-image': 'INVERT', 'sepia-image': 'SEPIA', 'sharpen-image': 'SHARP',
  'facebook-cover': 'COVER', 'linkedin-banner': 'BANNER', 'linkedin-post-image': 'POST', 'x-post-image': 'X POST', 'youtube-banner': 'YT',
  'file-type-detector': 'TYPE?', 'number-to-words': 'ONE', 'flip-video': 'FLIP', 'video-info': 'INFO',
  // text: shown as sample text
  'camel-case': 'camelCase', 'character-counter': '1,204 chars', 'constant-case': 'MAX_SIZE', lowercase: 'abc def', uppercase: 'ABC DEF', 'csv-editor': 'a,b,c',
  'find-and-replace': 'cat → dog', 'image-to-text': 'OCR', 'kebab-case': 'kebab-case', 'letter-counter': 'A: 12', 'line-counter': '42 lines',
  'markdown-editor': '# Title', 'markdown-table-generator': '| a | b |', 'ocr-pdf': 'OCR PDF', 'paragraph-counter': '¶ 6', 'pascal-case': 'PascalCase',
  'readability-checker': 'Grade 8', 'reading-time': '4 min', 'sentence-case': 'Sentence', 'sentence-counter': '12 sentences', 'shuffle-lines': 'c a b',
  'sort-lines': 'a b c', 'snake-case': 'snake_case', 'title-case': 'Title Case', 'word-counter': '248 words',
  // chart, swatch, compare, crop, split, receipt, merge, clock
  'claude-code-usage': 'CLAUDE', diskdebt: 'DISK', 'docker-space': 'DOCKER', 'folder-sizes': 'FOLDERS', 'git-year-receipt': 'GIT', 'instagram-post-size': 'IG POST',
  'instagram-story-size': 'IG STORY', 'local-ai-models': 'MODELS', 'token-counter': 'TOKENS', 'xcode-space': 'XCODE',
  'color-picker-from-image': 'PICK', 'contrast-checker': 'AA', 'shadow-generator': 'SHADOW', 'gradient-generator': 'GRADIENT', 'grayscale-image': 'GRAY',
  'grayscale-pdf': 'GRAY PDF', 'image-color-palette': 'PALETTE', 'compare-images': 'IMG', 'compare-pdf': 'PDF', 'text-diff': 'TXT', 'env-diff': '.ENV',
  'crop-image': 'CROP', 'resize-image': 'RESIZE', 'rotate-image': '90°', 'social-image-sizes': 'SIZES', 'crop-pdf': 'CROP', 'organize-pdf': 'ORDER',
  'crop-video': 'CROP', 'resize-video': 'RESIZE', 'rotate-video': '90°', 'extract-audio': 'AUDIO', 'video-frame-grabber': 'FRAME',
  'extract-pdf-pages': 'PICK', 'split-pdf': 'SPLIT', 'invoice-generator': 'INVOICE', 'subscriptions-statement': 'SUBS', 'merge-pdf': 'MERGE', 'pdf-n-up': '2-UP',
  stopwatch: 'LAP', 'world-clock': 'WORLD',
};
const esc = (s: string) => s.replace(/&(?!amp;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** A small tilted sticker in the top-left corner with the tool's subject word. */
const sticker = (word: string) => {
  const w = Math.max(30, word.length * 7 + 14);
  return `<g class="a-sticker" transform="rotate(-6 ${6 + w / 2} 16)"><rect class="a-accfill" x="6" y="6" width="${w}" height="20" rx="10"/><text class="a-lab a-lab--on" x="${6 + w / 2}" y="20" font-size="10.5" text-anchor="middle">${esc(word)}</text></g>`;
};
function otherLabels(t: Pick<ToolMeta, 'slug' | 'accepts' | 'category'>, lab: string): [string, string] {
  if (PAIRS[t.slug]) return PAIRS[t.slug];
  const exts = Array.from(new Set((t.accepts || []).filter((x) => x.startsWith('.')).map((x) => label(x.slice(1)))));
  if (exts.length > 1) return [exts[0], exts[1]];
  return ({ everyday: ['5 FT', 'CM'], dev: ['HEX', 'RGB'] } as Record<string, [string, string]>)[t.category] || [lab, 'NEW'];
}

// Drawing helpers -------------------------------------------------------------------------------------
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

function tile(x: number, y: number, w: number, h: number, lab = '', acc = false): string {
  const f = Math.min(12, w / 4);
  const fs = lab.length > 4 ? 9.5 : 11;
  return `<path class="${acc ? 'a-acc' : 'a-paper'} a-ink" d="M${x} ${y}h${w - f}l${f} ${f}v${h - f}h${-w}z"/><path class="a-ink a-none" d="M${x + w - f} ${y}v${f}h${f}"/>`
    + (lab ? `<text class="a-lab${acc ? ' a-lab--acc' : ''}" x="${x + w / 2}" y="${y + h - 10}" font-size="${fs}" text-anchor="middle">${lab}</text>` : '')
    + (h > 46 ? `<path class="a-faint" d="M${x + 8} ${y + 18}h${w - 24}M${x + 8} ${y + 26}h${w - 30}"/>` : '');
}
const arrow = (x1: number, x2: number, y: number) => `<path class="a-ink a-none" d="M${x1} ${y}H${x2}M${x2 - 7} ${y - 6}l7 6-7 6"/>`;
const bars = (seed: number, x0: number, x1: number, mid: number, amp: number, sel?: [number, number]) => {
  let out = '';
  for (let x = x0, i = 0; x <= x1; x += 7, i++) {
    const hgt = 6 + ((Math.sin(i * 0.9 + seed) + Math.sin(i * 0.37 + seed * 2)) * 0.5 + 0.5) * amp;
    const on = sel && x >= sel[0] && x <= sel[1];
    out += `<path class="${on ? 'a-acc-stroke' : 'a-ink'} a-none" d="M${x} ${mid - hgt / 2}v${hgt}"/>`;
  }
  return out;
};

function draw(m: Motif, t: Pick<ToolMeta, 'slug' | 'category' | 'accepts'>): string {
  const seed = hash(t.slug);
  const lab = (m === 'code' || m === 'glyph') && SUBJECT[t.slug] ? esc(SUBJECT[t.slug]) : formatLabel(t);
  switch (m) {
    case 'lock': return tile(60, 12, 66, 78, lab) + `<rect class="a-acc a-ink" x="132" y="44" width="46" height="38" rx="6"/><path class="a-ink a-none a-thick" d="M142 44v-8a13 13 0 0 1 26 0v${t.slug.startsWith('unlock') ? '-4' : '8'}"/><circle class="a-inkfill" cx="155" cy="62" r="4"/>`;
    case 'redact': return tile(70, 8, 100, 84, lab) + `<path class="a-faint" d="M82 30h76M82 62h60"/><rect class="a-inkfill" x="82" y="40" width="54" height="10" rx="2"/><rect class="a-inkfill" x="82" y="70" width="70" height="10" rx="2"/>`;
    case 'sliders': return `<rect class="a-paper a-ink" x="40" y="10" width="92" height="80" rx="6"/><path class="a-ink a-none" d="M48 80l22-26 14 16 12-12 28 22"/><circle class="a-accfill" cx="108" cy="32" r="8"/>`
      + [30, 50, 70].map((y, i) => `<path class="a-ink a-none" d="M146 ${y}h56"/><circle class="${i === 1 ? 'a-accfill' : 'a-paper'} a-ink" cx="${158 + i * 16}" cy="${y}" r="6"/>`).join('');
    case 'mosaic': { let c = ''; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) c += `<rect class="${(r * 4 + k + seed) % 5 === 0 ? 'a-acc' : 'a-paper'} a-ink" x="${64 + k * 29}" y="${10 + r * 28}" width="25" height="24" rx="3"/>`; return c; }
    case 'rec': return `<rect class="a-paper a-ink" x="40" y="12" width="160" height="76" rx="8"/><circle class="a-accfill" cx="62" cy="30" r="6"/><text class="a-lab" x="74" y="34" font-size="11">REC</text><text class="a-lab a-lab--acc" x="186" y="78" font-size="11" text-anchor="end">00:${String(seed % 60).padStart(2, '0')}</text><path class="a-ink a-none" d="M112 44v24l20-12z"/>`;
    case 'upscale': return tile(40, 40, 34, 44, '') + arrow(84, 110, 62) + tile(122, 8, 76, 84, '2X', true);
    case 'caption': return `<rect class="a-paper a-ink" x="46" y="8" width="148" height="84" rx="8"/><path class="a-ink a-none" d="M112 30v20l17-10z"/>`
      + `<rect class="a-inkfill" x="70" y="64" width="100" height="16" rx="3"/><path class="a-acc-stroke a-none" d="M80 72h40M126 72h34"/>`;
    case 'icons': return [44, 36, 28, 20].map((w, i, arr) => { const x = 40 + arr.slice(0, i).reduce((n, v) => n + v + 12, 0); return `<rect class="${i === 0 ? 'a-acc' : 'a-paper'} a-ink" x="${x}" y="${50 - w / 2}" width="${w}" height="${w}" rx="${w / 4.5}"/>`; }).join('')
      + `<path class="a-ink a-none" d="M54 50l8-8 8 8-8 8z"/>`;
    case 'convert': { const [a, b] = convertLabels(t.slug) || otherLabels(t, lab); return tile(46, 16, 54, 68, a) + arrow(110, 132, 50) + tile(142, 16, 54, 68, b, true); }
    case 'compress': return tile(40, 10, 64, 80, lab) + arrow(114, 138, 50) + tile(150, 28, 42, 52, lab, true)
      + `<rect class="a-accfill" x="186" y="14" width="38" height="18" rx="9"/><text class="a-lab a-lab--on" x="205" y="27" font-size="10" text-anchor="middle">−${40 + (seed % 45)}%</text>`;
    case 'merge': return tile(26, 10, 40, 50) + tile(36, 26, 40, 50) + tile(46, 42, 40, 50, lab) + arrow(100, 128, 50) + tile(140, 14, 58, 72, lab, true);
    case 'split': return tile(40, 14, 58, 72, lab) + arrow(108, 134, 50) + tile(146, 6, 34, 26, '', true) + tile(146, 37, 34, 26, '', true) + tile(146, 68, 34, 26, '', true);
    case 'trim': return `<rect class="a-acc-soft" x="86" y="16" width="72" height="68" rx="4"/>` + bars(seed % 7, 30, 210, 50, 48, [86, 158])
      + `<path class="a-ink a-none a-thick" d="M86 12v76M158 12v76M86 12h6M86 88h6M158 12h-6M158 88h-6"/>`;
    case 'crop': return tile(78, 18, 84, 64, lab) + `<rect class="a-dash a-none" x="64" y="8" width="112" height="84" rx="2"/>`
      + [[64, 8], [176, 8], [64, 92], [176, 92]].map(([x, y]) => `<rect class="a-acc a-ink" x="${x - 4}" y="${y - 4}" width="8" height="8" rx="1.5"/>`).join('');
    case 'erase': return tile(70, 12, 66, 78, lab) + `<circle class="a-acc a-ink" cx="160" cy="66" r="20"/><path class="a-ink a-none a-thick" d="M152 58l16 16M168 58l-16 16"/>`;
    case 'sign': return tile(62, 10, 92, 80, lab) + `<path class="a-acc-stroke a-none a-thick" d="M74 62c8-14 12-14 12-4s6 10 12-2 8-8 10 0 6 6 12-4 8 2 14 2"/><path class="a-ink a-none" d="M74 72h68"/>`;
    case 'grid': {
      let cells = '';
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
        const finder = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
        if (finder || ((seed >> ((r * 7 + c) % 31)) & 1)) cells += `<rect class="${finder ? 'a-inkfill' : (r + c) % 5 === 0 ? 'a-accfill' : 'a-inkfill'}" x="${86 + c * 10}" y="${15 + r * 10}" width="9" height="9" rx="1.5"/>`;
      }
      return `<rect class="a-paper a-ink" x="78" y="7" width="86" height="86" rx="6"/>` + cells;
    }
    case 'keypad': {
      let keys = '';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) keys += `<rect class="${r === 2 && c === 3 ? 'a-acc' : 'a-paper'} a-ink" x="${68 + c * 27}" y="${38 + r * 18}" width="22" height="14" rx="3"/>`;
      return `<rect class="a-paper a-ink" x="60" y="6" width="120" height="90" rx="8"/><rect class="a-acc-soft a-ink" x="68" y="12" width="104" height="20" rx="3"/><text class="a-lab" x="166" y="26" font-size="11" text-anchor="end">${(seed % 9000) / 100 + 10}</text>` + keys;
    }
    case 'clock': { const a = (seed % 12) * 30, b = (seed % 60) * 6; return `<circle class="a-paper a-ink" cx="120" cy="50" r="40"/>`
      + Array.from({ length: 12 }, (_, i) => `<path class="a-ink a-none" transform="rotate(${i * 30} 120 50)" d="M120 14v${i % 3 ? 4 : 7}"/>`).join('')
      + `<path class="a-ink a-none a-thick" transform="rotate(${a} 120 50)" d="M120 50v-20"/><path class="a-acc-stroke a-none a-thick" transform="rotate(${b} 120 50)" d="M120 50v-30"/><circle class="a-inkfill" cx="120" cy="50" r="3"/>`; }
    case 'compare': return tile(54, 12, 60, 78, 'A') + tile(126, 12, 60, 78, 'B') + `<rect class="a-accfill" x="132" y="38" width="40" height="7" rx="2"/><rect class="a-accfill a-dim" x="60" y="38" width="34" height="7" rx="2"/>`;
    case 'swatch': { const c = [`a-inkfill`, `a-accfill`, `a-paper`]; return c.map((k, i) => `<circle class="${k} a-ink" cx="${84 + i * 36}" cy="${50 + (i === 1 ? -8 : 6)}" r="24"/>`).join(''); }
    case 'receipt': return `<path class="a-paper a-ink" d="M86 6h68v84l-8.5-6-8.5 6-8.5-6-8.5 6-8.5-6-8.5 6-8.5-6-8.5 6z"/><path class="a-faint" d="M96 22h48M96 32h40M96 42h44"/><path class="a-ink a-none" d="M96 58h48"/><rect class="a-accfill" x="122" y="64" width="22" height="8" rx="2"/>`;
    case 'wave': return `<rect class="a-paper a-ink" x="22" y="14" width="196" height="72" rx="10"/>` + bars(seed % 5, 36, 204, 50, 40) + (t.slug.includes('record') || t.slug.includes('mic') ? `<circle class="a-accfill" cx="204" cy="26" r="5"/>` : '');
    case 'chart': return [44, 72, 30, 86, 58].map((hgt, i) => `<rect class="${i === 3 ? 'a-acc' : 'a-paper'} a-ink" x="${58 + i * 26}" y="${92 - hgt}" width="18" height="${hgt}" rx="3"/>`).join('') + `<path class="a-ink a-none" d="M48 92h146"/>`;
    case 'code': return `<rect class="a-paper a-ink" x="40" y="10" width="160" height="80" rx="8"/><path class="a-ink a-none" d="M40 26h160"/><circle class="a-accfill" cx="52" cy="18" r="3"/><circle class="a-inkfill a-dim" cx="62" cy="18" r="3"/>`
      + `<text class="a-lab" x="54" y="48" font-size="12">{</text><path class="a-faint" d="M66 56h50M66 66h76"/><rect class="a-accfill a-dim" x="120" y="52" width="40" height="7" rx="2"/><text class="a-lab" x="54" y="82" font-size="12">}</text><text class="a-lab a-lab--acc" x="190" y="82" font-size="10" text-anchor="end">${lab}</text>`;
    case 'text': return tile(70, 8, 100, 84, '') + `<path class="a-faint" d="M82 40h70M82 50h76M82 70h52"/><rect class="a-accfill a-dim" x="80" y="56" width="64" height="8" rx="2"/><text class="a-lab" x="82" y="32" font-size="12">${esc(SUBJECT[t.slug] || 'Aa')}</text>`;
    case 'glyph':
    default: {
      const icon = (ICONS as Record<string, string>)[t.category] ? (t.category as IconName) : 'sparkle';
      return `<rect class="a-paper a-ink" x="92" y="14" width="56" height="56" rx="10"/><rect class="a-none a-ink" x="92" y="14" width="56" height="62" rx="10"/>`
        + `<g transform="translate(104 26) scale(1.33)" class="a-ink a-none">${ICONS[icon]}</g><rect class="a-acc-soft" x="158" y="30" width="${Math.max(44, lab.length * 7 + 12)}" height="20" rx="4"/><text class="a-lab a-lab--acc" x="${158 + Math.max(44, lab.length * 7 + 12) / 2}" y="44" font-size="10" text-anchor="middle">${lab}</text>`;
    }
  }
}

/** Inline SVG for a tool card. Decorative: hidden from assistive tech. */
export function toolArt(t: Pick<ToolMeta, 'slug' | 'category' | 'accepts'>): string {
  const m = motifFor(t);
  const word = SUBJECT[t.slug];
  const extra = word && !['text', 'code', 'glyph', 'convert'].includes(m) ? sticker(word) : '';
  return `<svg class="art" viewBox="0 0 240 100" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">${draw(m, t)}${extra}</svg>`;
}
