/** Resize presets and labels. Pure. */
export { targetSize, type ResizeSpec } from '../convert-image/geometry';

/** Common social and web sizes in pixels. */
export const SOCIAL_PRESETS = [
  { id: 'ig-square', label: 'Instagram square, 1080 × 1080', width: 1080, height: 1080 },
  { id: 'ig-portrait', label: 'Instagram portrait, 1080 × 1350', width: 1080, height: 1350 },
  { id: 'story', label: 'Story or Reel, 1080 × 1920', width: 1080, height: 1920 },
  { id: 'og', label: 'Link preview (Open Graph), 1200 × 630', width: 1200, height: 630 },
  { id: 'x-post', label: 'X post, 1600 × 900', width: 1600, height: 900 },
  { id: 'linkedin', label: 'LinkedIn post, 1200 × 627', width: 1200, height: 627 },
  { id: 'yt-thumb', label: 'YouTube thumbnail, 1280 × 720', width: 1280, height: 720 },
  { id: 'hd', label: 'Full HD, 1920 × 1080', width: 1920, height: 1080 },
];

export function presetById(id: string) {
  return SOCIAL_PRESETS.find((p) => p.id === id) || SOCIAL_PRESETS[0];
}

/** Parse a positive whole number from a text field; null when empty or invalid. */
export function parseDim(v: string, max = 20000): number | null {
  const n = Number(v.trim());
  if (!v.trim() || !Number.isFinite(n) || n <= 0) return null;
  return Math.min(max, Math.round(n));
}
