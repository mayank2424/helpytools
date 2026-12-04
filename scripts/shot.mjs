// Usage: node scripts/shot.mjs <path> <width> <light|dark> <out.png> [fullPage=1] [browser=chromium]
import { chromium, webkit } from '@playwright/test';
const [path = '/', width = '1440', theme = 'light', out = 'shot.png', full = '1', which = 'chromium'] = process.argv.slice(2);
const browser = await (which === 'webkit' ? webkit : chromium).launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(width) < 700 ? 800 : 900 }, colorScheme: theme, deviceScaleFactor: Number(width) < 700 ? 2 : 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 3210}${path}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
await page.screenshot({ path: out, fullPage: full === '1' });
console.log(JSON.stringify({ out, overflowX: sw, errors }));
await browser.close();
