/**
 * Editorial picks for navigation and the home page. Slugs that don't exist (yet) are skipped by the callers,
 * so this list can name tools before they ship.
 */
import type { CategoryId } from '../tools/categories';

/** The jobs people search for most, shown as one-tap quick actions. */
export const QUICK_ACTIONS = [
  'image-editor', 'compress-image', 'merge-pdf', 'compress-pdf', 'remove-background', 'convert-image', 'heic-to-jpg',
  'pdf-to-jpg', 'split-pdf', 'compress-video', 'video-to-gif', 'trim-video', 'transcribe-audio', 'json-formatter',
  'qr-code-generator', 'password-generator', 'word-counter', 'unit-converter', 'remove-exif', 'trim-audio',
];

/** Per category: the tools to show first (in the Tools menu and on the home page). */
export const TOP_BY_CATEGORY: Record<CategoryId, string[]> = {
  pdf: ['merge-pdf', 'compress-pdf', 'split-pdf', 'pdf-to-jpg', 'sign-pdf', 'images-to-pdf', 'organize-pdf', 'fill-pdf-form', 'ocr-pdf', 'protect-pdf', 'unlock-pdf', 'redact-pdf'],
  image: ['image-editor', 'compress-image', 'remove-background', 'heic-to-jpg', 'resize-image', 'convert-image', 'crop-image', 'upscale-image', 'image-to-text', 'add-text-to-image', 'collage-maker', 'remove-exif'],
  video: ['compress-video', 'trim-video', 'video-to-gif', 'screen-recorder', 'convert-video', 'auto-captions', 'merge-videos', 'extract-audio', 'crop-video', 'mute-video', 'burn-subtitles', 'webcam-recorder'],
  audio: ['transcribe-audio', 'convert-audio', 'trim-audio', 'voice-recorder', 'change-volume', 'merge-audio', 'fade-audio', 'ringtone-maker', 'online-tuner', 'metronome'],
  text: ['word-counter', 'clean-ai-text', 'text-diff', 'case-converter', 'markdown-editor', 'csv-editor', 'spreadsheet-converter', 'find-and-replace'],
  ai: ['token-counter', 'llm-cost-calculator', 'context-packer', 'prompt-builder', 'prompt-template-filler', 'mcp-config-builder', 'claude-md-checker', 'skill-md-validator', 'claude-code-usage', 'local-ai-models'],
  security: ['file-encryption', 'text-encryption', 'password-strength', 'passphrase-generator', 'totp-generator', 'secret-scanner', 'file-privacy-check', 'hash-generator'],
  social: ['social-image-sizes', 'thread-splitter', 'post-length-checker', 'unicode-text-styler', 'link-in-bio-qr', 'og-image-maker', 'hashtag-formatter', 'caption-formatter'],
  dev: ['json-formatter', 'jwt-decoder', 'base64', 'regex-tester', 'qr-code-generator', 'uuid-generator', 'timestamp-converter', 'hash-generator'],
  everyday: ['unit-converter', 'currency-converter', 'time-zone-converter', 'percentage-calculator', 'invoice-generator', 'zip-files', 'age-calculator', 'timer'],
  mac: ['diskdebt', 'folder-sizes', 'xcode-space', 'docker-space', 'wrong-audio-output', 'airpods-mic-check', 'plist-viewer', 'launchd-plist-builder'],
  receipts: ['meeting-cost-receipt', 'subscriptions-statement', 'git-year-receipt'],
};

/**
 * Illustrative mini statements for the home page category cards. They show the kind of receipt a tool prints,
 * marked "Example" on the page; they are not measurements.
 */
export const EXAMPLES: Partial<Record<CategoryId, { slug: string; title: string; lines: [string, string][]; total: [string, string] }>> = {
  pdf: { slug: 'merge-pdf', title: 'Merge statement', lines: [['contract.pdf', '6 pages'], ['annex-a.pdf', '3 pages'], ['scan-signed.pdf', '2 pages']], total: ['One PDF', '11 pages'] },
  image: { slug: 'compress-image', title: 'Compression statement', lines: [['IMG_2041.heic', '3.1 → 0.8 MB'], ['banner.png', '1.2 → 0.3 MB'], ['Location data', 'removed']], total: ['Saved', '3.2 MB'] },
  video: { slug: 'video-to-gif', title: 'GIF statement', lines: [['demo.mov', '0:04 to 0:09'], ['Width', '480 px'], ['Frame rate', '15 fps']], total: ['GIF', '1.9 MB'] },
  audio: { slug: 'trim-audio', title: 'Trim statement', lines: [['voice-note.m4a', '3:12'], ['Kept', '0:41 to 1:20'], ['Fade out', '1.5 s']], total: ['New length', '0:39'] },
  text: { slug: 'clean-ai-text', title: 'Clean-up statement', lines: [['Hidden characters', '14 removed'], ['Broken line wraps', '9 joined'], ['Smart quotes', 'straightened']], total: ['Clean text', 'ready'] },
  dev: { slug: 'jwt-decoder', title: 'Token statement', lines: [['Algorithm', 'HS256'], ['Issued', '2 Dec, 09:14'], ['Expires', 'in 58 min']], total: ['Status', 'valid time'] },
  everyday: { slug: 'unit-converter', title: 'Conversion statement', lines: [['5 ft 11 in', '180.3 cm'], ['72 °F', '22.2 °C'], ['26.2 mi', '42.2 km']], total: ['Units', 'exact'] },
  mac: { slug: 'diskdebt', title: 'Disk debt statement', lines: [['node_modules', '18.8 GB'], ['Xcode', '9.6 GB'], ['Local AI models', '7.1 GB']], total: ['Outstanding', '41.2 GB'] },
};

/** Ready-made chains suggested when a file is dropped on the home page. The first step must accept the file. */
export const RECIPES: { title: string; steps: string[] }[] = [
  { title: 'iPhone photos, ready to share', steps: ['heic-to-jpg', 'resize-image', 'remove-exif'] },
  { title: 'Smaller photos without location', steps: ['compress-image', 'remove-exif'] },
  { title: 'Scans into one searchable PDF', steps: ['images-to-pdf', 'ocr-pdf'] },
  { title: 'Merge, then shrink for email', steps: ['merge-pdf', 'compress-pdf'] },
  { title: 'PDF pages as images', steps: ['pdf-to-jpg', 'compress-image'] },
  { title: 'Clip a video into a GIF', steps: ['trim-video', 'video-to-gif'] },
  { title: 'Video for a chat app', steps: ['trim-video', 'compress-video'] },
  { title: 'Ringtone from a song', steps: ['trim-audio', 'fade-audio', 'ringtone-maker'] },
  { title: 'Voice note to text', steps: ['convert-audio', 'transcribe-audio'] },
];
