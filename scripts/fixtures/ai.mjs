// Generates the AI batch fixtures in tests/fixtures/ai. Needs macOS `say`, ffmpeg and Playwright's Chromium.
// Run from the repo root: node scripts/fixtures/ai.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'ai');
mkdirSync(OUT, { recursive: true });
const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);

// Speech: a short English sentence spoken by macOS `say`, as 16 kHz mono WAV and MP3.
const aiff = join(OUT, 'speech.aiff');
execFileSync('say', ['-v', 'Samantha', '-o', aiff, 'The quick brown fox jumps over the lazy dog. Coffee tastes better in the morning.']);
ff('-i', aiff, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', join(OUT, 'speech.wav'));
ff('-i', aiff, '-ar', '22050', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', join(OUT, 'speech.mp3'));
// A small H.264 + AAC video with the same speech over a plain picture (for auto-captions).
ff('-f', 'lavfi', '-i', 'color=c=0x334455:s=320x180:r=15', '-i', aiff, '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '30', '-c:a', 'aac', '-b:a', '48k', join(OUT, 'speech.mp4'));
rmSync(aiff);
// Silence only (no speech) and a corrupt file with an audio extension.
ff('-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono', '-t', '3', '-c:a', 'pcm_s16le', join(OUT, 'silence.wav'));
writeFileSync(join(OUT, 'corrupt.mp3'), Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 73 + 41) % 256)));
writeFileSync(join(OUT, 'corrupt.mp4'), Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 31 + 7) % 256)));
writeFileSync(join(OUT, 'corrupt.png'), Buffer.from(Array.from({ length: 2048 }, (_, i) => (i * 57 + 13) % 256)));

// Images drawn by Chromium.
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function shot(html, w, hgt, name, omitBackground = false) {
  await page.setViewportSize({ width: w, height: hgt });
  await page.setContent(`<html><body style="margin:0">${html}</body></html>`);
  await page.screenshot({ path: join(OUT, name), omitBackground, clip: { x: 0, y: 0, width: w, height: hgt } });
}
// OCR: printed text, black on white.
await shot(`<div style="width:900px;height:260px;background:#fff;color:#111;font:40px/1.5 Helvetica,Arial,sans-serif;padding:30px 40px;box-sizing:border-box">
  Invoice number 48213<br>Fresh oranges and green apples<br>Total due by Friday</div>`, 900, 260, 'printed-text.png');
// Background removal: a red apple-like subject (circle with a leaf) on a plain light grey background.
await shot(`<div style="width:480px;height:360px;background:#e9e9e9;position:relative">
  <div style="position:absolute;left:150px;top:90px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ff6b5b,#c0281b 70%)"></div>
  <div style="position:absolute;left:236px;top:60px;width:14px;height:44px;background:#5b3a1e;border-radius:6px"></div>
  <div style="position:absolute;left:250px;top:62px;width:52px;height:26px;background:#3f9b3a;border-radius:0 30px 0 30px"></div></div>`, 480, 360, 'subject.png');
// Upscale: a small picture with edges and text.
await shot(`<div style="width:96px;height:64px;background:#fdf6e3;position:relative;font:bold 18px Helvetica">
  <div style="position:absolute;left:8px;top:8px;width:30px;height:30px;background:#268bd2;border-radius:50%"></div>
  <div style="position:absolute;left:46px;top:12px;color:#d33682">fn</div>
  <div style="position:absolute;left:8px;top:44px;width:80px;height:6px;background:#2aa198"></div></div>`, 96, 64, 'small.png');
await browser.close();
console.log('ai fixtures written to', OUT);
