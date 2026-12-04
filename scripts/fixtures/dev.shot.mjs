// Screenshot helper for the Developer batch: node scripts/fixtures/dev.shot.mjs <slug> <width> <light|dark> <out.png> [clickExample=1]
import { chromium } from '@playwright/test';
const [slug, width = '1440', theme = 'light', out = 'shot.png', ex = '1'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(width) < 700 ? 800 : 900 }, colorScheme: theme, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:3210/${slug}`, { waitUntil: 'networkidle' });
await page.waitForSelector('[data-tool-root]:not([aria-busy])');
if (ex === '1') { const b = page.getByRole('button', { name: 'Try an example' }).first(); if (await b.count()) await b.click(); }
await page.waitForTimeout(700);
const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const el = page.locator('.tool-body');
await el.screenshot({ path: out });
console.log(JSON.stringify({ out, overflowX: sw, errors }));
await browser.close();
