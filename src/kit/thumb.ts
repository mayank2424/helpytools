/**
 * Small file previews, made on the device: a thumbnail for photos, a first frame for videos, a sound wave for audio,
 * the first lines for text, and a type badge for everything else. Object URLs are released once the preview loads.
 */
import { h } from './dom';

export type FileKind = 'Photo' | 'Video' | 'Audio' | 'PDF' | 'Text' | 'Archive' | 'Document' | 'File';

export const extOf = (f: { name: string; type?: string }) =>
  (f.name.includes('.') ? f.name.split('.').pop() || '' : (f.type || '').split('/')[1] || 'file').slice(0, 5).toUpperCase();

export function kindOf(f: { name: string; type?: string }): FileKind {
  const t = f.type || '', e = extOf(f).toLowerCase();
  if (t.startsWith('image/') || ['heic', 'heif', 'webp', 'avif', 'jpg', 'jpeg', 'png', 'gif'].includes(e)) return 'Photo';
  if (t.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv'].includes(e)) return 'Video';
  if (t.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'].includes(e)) return 'Audio';
  if (t === 'application/pdf' || e === 'pdf') return 'PDF';
  if (t.startsWith('text/') || ['json', 'csv', 'md', 'txt', 'xml', 'yaml', 'yml', 'html', 'js', 'ts', 'css', 'srt', 'vtt'].includes(e)) return 'Text';
  if (['zip', 'rar', '7z', 'gz', 'tar'].includes(e)) return 'Archive';
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt'].includes(e)) return 'Document';
  return 'File';
}

/** Plural word for a set of kinds, used while dragging: "2 PDFs", "3 photos", "4 files". */
export function kindWord(kinds: FileKind[], n: number): string {
  const one = new Set(kinds).size === 1 ? kinds[0] : 'File';
  const word = { Photo: 'photo', Video: 'video', Audio: 'audio file', PDF: 'PDF', Text: 'text file', Archive: 'archive', Document: 'document', File: 'file' }[one];
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Guess a kind from a MIME type alone (all a drag event shows before the drop). */
export function kindOfType(type: string): FileKind {
  return kindOf({ name: '', type });
}

export function fileThumb(f: File, size: 'sm' | 'md' = 'md'): HTMLElement {
  const kind = kindOf(f);
  const box = h('span', { class: `fthumb fthumb--${size} fthumb--${kind.toLowerCase()}`, 'aria-hidden': 'true' });
  const badge = () => box.replaceChildren(h('span', { class: 'fthumb__ext' }, extOf(f) || kind));
  if (kind === 'Photo' && f.size < 60_000_000) {
    const url = URL.createObjectURL(f);
    const img = h('img', { src: url, alt: '', decoding: 'async', loading: 'lazy' }) as HTMLImageElement;
    img.addEventListener('load', () => URL.revokeObjectURL(url), { once: true });
    img.addEventListener('error', () => { URL.revokeObjectURL(url); badge(); }, { once: true });
    box.append(img);
  } else if (kind === 'Video') {
    const url = URL.createObjectURL(f);
    const v = h('video', { src: `${url}#t=0.1`, preload: 'metadata', playsinline: '' }) as HTMLVideoElement;
    v.muted = true;
    v.addEventListener('loadeddata', () => setTimeout(() => URL.revokeObjectURL(url), 500), { once: true });
    v.addEventListener('error', () => { URL.revokeObjectURL(url); badge(); }, { once: true });
    box.append(v, h('span', { class: 'fthumb__play' }, '▶'));
  } else if (kind === 'Audio') {
    box.append(h('span', { class: 'fthumb__wave' }, ...Array.from({ length: 5 }, () => h('i'))), h('span', { class: 'fthumb__ext' }, extOf(f)));
  } else if (kind === 'Text' && f.size < 5_000_000) {
    const pre = h('span', { class: 'fthumb__snip' });
    box.append(pre, h('span', { class: 'fthumb__ext' }, extOf(f)));
    f.slice(0, 400).text().then((t) => { pre.textContent = t.slice(0, 160); }).catch(badge);
  } else {
    box.append(h('span', { class: 'fthumb__ext' }, extOf(f) || kind));
  }
  return box;
}
