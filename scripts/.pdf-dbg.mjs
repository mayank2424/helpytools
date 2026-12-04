import { chromium, webkit } from '@playwright/test';
const [,, slug, files, btn, engine] = process.argv;
const browser = await (process.env.WK ? webkit : chromium).launch();
const page = await browser.newPage();
page.on('console', (m) => console.log('console', m.type(), m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('pageerror', String(e)));
page.on('request', (r) => { if (!r.url().includes('localhost')) console.log('EXTERNAL', r.url()); });
await page.goto('http://localhost:3210/' + slug);
await page.waitForSelector('[data-tool-root]:not([aria-busy])');
if (files) await page.locator('[data-tool-root] input[type=file]').first().setInputFiles(files.split(',').map((f) => process.cwd() + '/tests/fixtures/pdf/' + f));
await page.waitForTimeout(2500);
if (btn) { await page.getByRole('button', { name: btn, exact: true }).click(); await page.waitForTimeout(6000); }
console.log('ERROR:', await page.locator('[data-tool-error]').textContent());
console.log('RESULT:', (await page.locator('[data-tool-result]').textContent())?.slice(0, 300));
console.log('ROOT:', (await page.locator('[data-tool-root]').innerText()).slice(0, 800));
await page.screenshot({ path: process.env.SHOT || '/private/tmp/claude-501/-Users-mayankgupta-Work-personal/a150cb38-657d-4bbd-aeb9-70fcd34d299b/scratchpad/dbg.png', fullPage: true });
await browser.close();
