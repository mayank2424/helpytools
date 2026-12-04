/**
 * Renders HelpyTools's PNG images with headless Chromium so they use the real Plex fonts.
 *   node scripts/render-images.mjs icons   -> public/favicon-32.png, apple-touch-icon.png, icon-192.png, icon-512.png
 *   node scripts/render-images.mjs og      -> dist/og/<slug>.png, <category>.png, for.png, for-<profession>.png, chain, pinned,
 *                                              privacy, search and default.png (cached in .og-cache)
 */
import { chromium } from '@playwright/test';
import { readFile, writeFile, mkdir, copyFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const font = async (f) => `data:font/woff2;base64,${(await readFile(join(ROOT, 'public/fonts', f))).toString('base64')}`;
const FACES = async () => {
  const faces = [['Plex Sans', 400, 'plex-sans-400.woff2'], ['Plex Sans', 600, 'plex-sans-600.woff2'], ['Plex Mono', 500, 'plex-mono-500.woff2'], ['Plex Mono', 600, 'plex-mono-600.woff2'], ['Plex Mono', 700, 'plex-mono-700.woff2']];
  return (await Promise.all(faces.map(async ([fam, w, f]) => `@font-face{font-family:'${fam}';font-weight:${w};src:url(${await font(f)}) format('woff2')}`))).join('\n');
};

const CAT = { pdf: 'PDF', image: 'Images', video: 'Video', audio: 'Audio', text: 'Text and documents', ai: 'AI', dev: 'Developer', security: 'Security', social: 'Social', everyday: 'Everyday', mac: 'Mac', receipts: 'Receipts' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const MARK = async () => `data:image/svg+xml;base64,${(await readFile(join(ROOT, 'public/favicon.svg'))).toString('base64')}`;

function iconHtml(size, faces, bleed, mark) {
  // Bleed icons (home screen) fill the square with the cobalt tile; the OS rounds the corners itself.
  return `<!doctype html><style>
  html,body{margin:0;width:${size}px;height:${size}px;background:${bleed ? '#2B4BD6' : 'transparent'};display:grid;place-items:center}
  img{width:${size}px;height:${size}px;display:block}
  </style><img src="${mark}">`;
}

function ogHtml({ title, kicker, summary }, faces, mark) {
  const size = title.length > 26 ? 76 : title.length > 18 ? 88 : 100;
  return `<!doctype html><style>${faces}
  *{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;background:#FAF5EC;color:#2B2219}
  body{padding:64px 72px;display:flex;flex-direction:column;font-family:'Plex Sans'}
  .top{display:flex;align-items:center;gap:14px}
  .key{width:56px;height:56px;display:block}
  .word{font:700 38px/1 'Plex Sans';letter-spacing:-0.02em}.word span{color:#2B4BD6}
  .kicker{margin-left:auto;font:600 20px/1 'Plex Mono';letter-spacing:.08em;text-transform:uppercase;color:#9A3412;border:2px solid #C2410C;border-radius:999px;padding:10px 14px}
  h1{font:600 ${size}px/1.02 'Plex Sans';letter-spacing:-0.03em;margin:auto 0 22px;max-width:1000px}
  p{font:400 32px/1.35 'Plex Sans';color:#4A463D;margin:0;max-width:980px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .foot{margin-top:40px;padding-top:22px;border-top:2px dashed #B9B09D;display:flex;justify-content:space-between;font:500 21px/1 'Plex Mono';color:#5C574C}
  </style>
  <div class="top"><img class="key" src="${mark}"><div class="word">Helpy<span>Tools</span></div>${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ''}</div>
  <h1>${esc(title)}</h1><p>${esc(summary)}</p>
  <div class="foot"><span>Free. Runs in your browser.</span><span>Your files never leave your device.</span></div>`;
}

async function icons() {
  const faces = await FACES();
  const mark = await MARK();
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [file, size, bleed] of [['favicon-32.png', 32, false], ['apple-touch-icon.png', 180, true], ['icon-192.png', 192, true], ['icon-512.png', 512, true]]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(iconHtml(size, faces, bleed, mark));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(ROOT, 'public', file), omitBackground: !bleed });
    console.log('wrote public/' + file);
  }
  await browser.close();
}

async function og() {
  const dist = join(ROOT, 'dist');
  const tools = JSON.parse(await readFile(join(dist, 'tools.json'), 'utf8'));
  const roles = JSON.parse(await readFile(join(dist, 'roles.json'), 'utf8'));
  const jobs = [
    { name: 'default', title: 'Free tools for the work you do, all inside your browser.', kicker: '', summary: 'For designers, developers, DevRel, filmmakers, creators and students. No uploads, no sign up.' },
    { name: 'for', title: 'One free toolkit for the work you do.', kicker: 'By profession', summary: `Toolkits for ${roles.map((r) => r.plural).slice(0, -1).join(', ')} and ${roles.at(-1).plural}.` },
    ...roles.map((r) => ({ name: `for-${r.id}`, title: r.headline, kicker: `For ${r.plural}`.length > 24 ? `For ${r.name}s` : `For ${r.plural}`, summary: `${r.tools} free tools. ${r.tagline}` })),
    { name: 'chain', title: 'Chains: one tool after another.', kicker: 'Chains', summary: 'Send the result of one tool straight into the next, like HEIC to JPG, then resize, then compress.' },
    { name: 'pinned', title: 'Your tools, pinned and ready.', kicker: 'Your tools', summary: 'Favourites, your kit and your progress, kept in this browser only.' },
    { name: 'privacy', title: 'Nothing you open here is uploaded.', kicker: 'Privacy', summary: 'Every tool runs in your browser. No account, no trackers, no file ever leaves your device.' },
    { name: 'search', title: 'Search every tool.', kicker: 'Search', summary: 'Find the right tool by what you need done: compress, convert, merge, trim, count and more.' },
    ...Object.entries(CAT).map(([id, name]) => ({ name: id, title: `${name} tools`, kicker: `${tools.filter((t) => t.c === id).length} tools`, summary: `Free ${name.toLowerCase()} tools that run in your browser.` })),
    ...tools.map((t) => ({ name: t.s, title: t.n, kicker: CAT[t.c] || '', summary: t.d })),
  ];
  const faces = await FACES();
  const mark = await MARK();
  const cacheDir = join(ROOT, '.og-cache');
  await mkdir(cacheDir, { recursive: true });
  await mkdir(join(dist, 'og'), { recursive: true });
  let browser = null; let page = null; let made = 0;
  for (const j of jobs) {
    const html = ogHtml(j, faces, mark);
    const key = createHash('sha256').update(html).digest('hex').slice(0, 20);
    const cached = join(cacheDir, `${key}.png`);
    try { await access(cached); } catch {
      if (!browser) { browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 1200, height: 630 } }); }
      await page.setContent(html);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: cached });
      made++;
    }
    await copyFile(cached, join(dist, 'og', `${j.name}.png`));
  }
  if (browser) await browser.close();
  console.log(`og: ${jobs.length} images (${made} rendered, ${jobs.length - made} from cache)`);
}

const mode = process.argv[2];
if (mode === 'icons') await icons();
else if (mode === 'og') await og();
else { console.error('usage: node scripts/render-images.mjs icons|og'); process.exit(1); }
