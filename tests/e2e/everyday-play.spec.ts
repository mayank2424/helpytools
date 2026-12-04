import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openTool, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

const PLAY_SLUGS = ['timer', 'stopwatch', 'pomodoro-timer', 'random-picker', 'spin-the-wheel', 'dice-roller', 'currency-converter'];

/** Fake clock that only moves when the test says so. */
async function frozenClock(page: Page) {
  await page.clock.install({ time: new Date('2026-12-02T10:00:00Z') });
}
async function freeze(page: Page) {
  await page.clock.pauseAt(new Date('2026-12-02T11:00:00Z'));
}

const ecb = () => {
  const xml = readFileSync(join(process.cwd(), 'public', 'engines', 'rates', 'eurofxref-daily.xml'), 'utf8');
  const date = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)![1];
  const rate = (c: string) => Number(new RegExp(`currency=['"]${c}['"]\\s+rate=['"]([\\d.]+)['"]`).exec(xml)![1]);
  return { date, rate };
};
const fmt2 = (n: number) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

test.describe('everyday play', () => {
  test('timer counts down, shows time left in the title and ends @mobile', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await frozenClock(page);
    await openTool(page, 'timer');
    await freeze(page);
    const display = page.locator('[data-timer-display]');
    const original = await page.title();
    await page.getByRole('button', { name: '1 min', exact: true }).click();
    await expect(display).toHaveText('01:00');
    await expect(page).toHaveTitle('01:00 left · Timer');
    await page.clock.runFor(30_000);
    await expect(display).toHaveText('00:30');
    await expect(page).toHaveTitle('00:30 left · Timer');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.clock.runFor(60_000);
    await expect(display).toHaveText('00:30');
    await page.getByRole('button', { name: 'Resume' }).click();
    await page.clock.runFor(31_000);
    await expect(page.locator('[data-timer-status]')).toHaveText('Time is up');
    await expect(display).toHaveText('00:00');
    await expect(page).toHaveTitle('Time is up · Timer');
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page).toHaveTitle(original);
    await expect(display).toHaveText('01:00');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('timer keeps time from timestamps and rejects a zero time', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await frozenClock(page);
    await openTool(page, 'timer');
    await freeze(page);
    await page.getByLabel('Hours').fill('0');
    await page.getByLabel('Minutes').fill('0');
    await page.getByLabel('Seconds').fill('0');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(toolError(page)).toHaveText('Set a time longer than zero.');
    await page.getByLabel('Minutes').fill('2');
    await page.getByLabel('Seconds').fill('5');
    await expect(toolError(page)).toBeHidden();
    await page.getByRole('button', { name: 'Start' }).click();
    // One big jump (like a sleeping background tab) still lands on the right time.
    await page.clock.fastForward(65_000);
    await expect(page.locator('[data-timer-display]')).toHaveText('01:00');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('stopwatch laps, Space key and exact CSV export', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await frozenClock(page);
    await openTool(page, 'stopwatch');
    await freeze(page);
    const display = page.locator('[data-stopwatch-display]');
    await page.locator('h1').click();
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await page.clock.runFor(1500);
    await page.getByRole('button', { name: 'Lap', exact: true }).click();
    await page.clock.runFor(2500);
    await page.getByRole('button', { name: 'Lap', exact: true }).click();
    await page.clock.runFor(1200);
    await page.getByRole('button', { name: 'Lap', exact: true }).click();
    await page.locator('h1').click();
    await page.keyboard.press('Space');
    await expect(display).toHaveText('00:05.20');
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    const rows = page.locator('table tbody tr');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('Lap 3');
    await expect(rows.nth(0)).toContainText('Fastest');
    await expect(rows.nth(1)).toContainText('Slowest');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export laps as CSV' }).click()]);
    expect(dl.suggestedFilename()).toBe('stopwatch-laps.csv');
    expect((await readDownload(dl)).toString()).toBe(
      'Lap,Lap time,Split time,Lap ms,Split ms\r\n'
      + '1,00:01.50,00:01.50,1500,1500\r\n'
      + '2,00:02.50,00:04.00,2500,4000\r\n'
      + '3,00:01.20,00:05.20,1200,5200\r\n',
    );
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(display).toHaveText('00:00.00');
    await expect(rows).toHaveCount(0);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('pomodoro switches from focus to a short break and validates lengths', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await frozenClock(page);
    await openTool(page, 'pomodoro-timer');
    await freeze(page);
    const phase = page.locator('[data-pomo-phase]');
    await page.getByLabel('Focus', { exact: true }).fill('0');
    await expect(toolError(page)).toHaveText('Focus length must be a whole number of minutes from 1 to 180.');
    await page.getByLabel('Focus', { exact: true }).fill('1');
    await page.getByLabel('Short break').fill('2');
    await expect(toolError(page)).toBeHidden();
    await expect(page.locator('[data-pomo-display]')).toHaveText('01:00');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(phase).toHaveText('Focus');
    await page.clock.runFor(30_000);
    await expect(page).toHaveTitle('00:30 Focus · Pomodoro');
    await page.clock.runFor(31_000);
    await expect(phase).toHaveText('Short break');
    await expect(page.locator('[data-pomo-display]')).toHaveText('01:59');
    await expect(page.getByText('Focus sessions done')).toBeVisible();
    await expect(page.locator('.stat b').first()).toHaveText('1');
    await page.getByRole('button', { name: 'Skip to next' }).click();
    await expect(phase).toHaveText('Focus');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('random picker picks distinct items without repeats @mobile', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'random-picker');
    const names = ['Ana', 'Ben', 'Chloe', 'Dev', 'Esha', 'Farid', 'Grace', 'Hiro'];
    await page.getByLabel('Items, one per line').fill(names.join('\n'));
    await page.getByLabel('How many to pick').fill('3');
    await page.getByRole('button', { name: 'Pick', exact: true }).click();
    const picked = page.locator('[data-picker-result] li');
    await expect(picked).toHaveCount(3);
    const first = (await picked.allTextContents()).map((s) => s.trim());
    await page.getByRole('button', { name: 'Pick', exact: true }).click();
    await expect(page.locator('[data-picker-info]')).toHaveText('8 items, 2 left to draw');
    const second = (await picked.allTextContents()).map((s) => s.trim());
    const all = [...first, ...second];
    expect(new Set(all).size).toBe(6);
    for (const n of all) expect(names).toContain(n);
    await page.getByRole('button', { name: 'Pick', exact: true }).click();
    await expect(toolError(page)).toHaveText('There are only 2 items left to pick from. Pick fewer or start over.');
    await page.getByRole('button', { name: 'Start over' }).click();
    await page.getByLabel('Items, one per line').fill('   \n  ');
    await page.getByRole('button', { name: 'Pick', exact: true }).click();
    await expect(toolError(page)).toHaveText('Add at least one item, one per line.');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('spin the wheel lands on an entry, instantly with reduced motion', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openTool(page, 'spin-the-wheel');
    const entries = ['Pizza', 'Sushi', 'Tacos', 'Curry', 'Burgers', 'Salad'];
    await page.getByLabel('Entries, one per line').fill(entries.join('\n'));
    await expect(page.locator('canvas')).toHaveAttribute('aria-label', /^Wheel with 6 entries: Pizza, Sushi, Tacos, Curry, Burgers, Salad\./);
    await page.getByRole('button', { name: 'Spin' }).click();
    const result = page.locator('[data-wheel-result]');
    await expect(result).toBeVisible();
    expect(entries).toContain((await result.textContent())!.trim());
    await page.getByRole('button', { name: /^Remove .* from wheel$/ }).click();
    await expect(page.locator('canvas')).toHaveAttribute('aria-label', /^Wheel with 5 entries/);
    await page.getByLabel('Entries, one per line').fill('Only one');
    await page.getByRole('button', { name: 'Spin' }).click();
    await expect(toolError(page)).toHaveText('Add at least two entries, one per line, to spin the wheel.');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('spin the wheel animates to a result @mobile', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await frozenClock(page);
    await openTool(page, 'spin-the-wheel');
    await freeze(page);
    await page.getByLabel('Entries, one per line').fill('Yes\nNo');
    await page.getByRole('button', { name: 'Use example' }).click();
    await page.clock.runFor(300);
    await page.getByRole('button', { name: 'Spin' }).click();
    await expect(page.getByRole('button', { name: 'Spin' })).toBeDisabled();
    await page.clock.runFor(5000);
    await expect(page.locator('[data-wheel-result]')).toBeVisible();
    expect(['Pizza', 'Sushi', 'Tacos', 'Curry', 'Burgers', 'Salad']).toContain((await page.locator('[data-wheel-result]').textContent())!.trim());
    await expect(page.getByRole('button', { name: 'Spin' })).toBeEnabled();
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('dice roller reads notation, stays in bounds and flips a coin', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'dice-roller');
    const inp = page.getByLabel('Dice notation');
    await inp.fill('2d6+1');
    await expect(page.locator('#ev-dr-hint')).toHaveText('2d6+1: from 3 to 13');
    for (let i = 0; i < 8; i++) {
      await page.getByRole('button', { name: 'Roll', exact: true }).click();
      const detail = (await page.locator('[data-dice-detail]').textContent())!;
      const m = /^2d6 \[(\d), (\d)\] \+ 1 = (\d+)$/.exec(detail);
      expect(m, detail).not.toBeNull();
      const [a, b, t] = [Number(m![1]), Number(m![2]), Number(m![3])];
      expect(a).toBeGreaterThanOrEqual(1); expect(a).toBeLessThanOrEqual(6);
      expect(b).toBeGreaterThanOrEqual(1); expect(b).toBeLessThanOrEqual(6);
      expect(t).toBe(a + b + 1);
      await expect(page.locator('[data-dice-total]')).toHaveText(String(t));
    }
    await expect(page.locator('table tbody tr')).toHaveCount(8);
    await inp.fill('2x6');
    await inp.press('Enter');
    await expect(toolError(page)).toHaveText('Use dice notation like 2d6+1, d20, 3d8-2 or 4dF. Could not read "2x6".');
    await page.getByRole('button', { name: 'Roll one 20 sided die' }).click();
    await expect(toolError(page)).toBeHidden();
    const d20 = Number(await page.locator('[data-dice-total]').textContent());
    expect(d20).toBeGreaterThanOrEqual(1); expect(d20).toBeLessThanOrEqual(20);
    await page.getByRole('button', { name: 'Flip a coin' }).click();
    await expect(page.locator('[data-dice-total]')).toHaveText(/^(Heads|Tails)$/);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('currency converter uses ECB rates with exact cross rates @mobile', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    const { date, rate } = ecb();
    await openTool(page, 'currency-converter');
    const source = page.locator('[data-rates-source]');
    await expect(source).toContainText('European Central Bank reference rates');
    const [y, m, d] = date.split('-').map(Number);
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    await expect(page.locator('[data-rates-date]')).toHaveText(`${d} ${months[m - 1]} ${y}`);
    await expect(source).toContainText('not what a bank');
    await page.getByLabel('Amount', { exact: true }).fill('100');
    await page.getByLabel('From', { exact: true }).selectOption('USD');
    await page.getByLabel('To', { exact: true }).selectOption('INR');
    await expect(page.locator('[data-cc-result]')).toHaveText(fmt2((100 / rate('USD')) * rate('INR')));
    await expect(page.locator('[data-cc-from]')).toHaveText('100.00 USD =');
    await page.getByRole('button', { name: 'Swap currencies' }).click();
    await expect(page.locator('[data-cc-result]')).toHaveText(fmt2((100 / rate('INR')) * rate('USD')));
    await page.getByLabel('Amount', { exact: true }).fill('1,250.50');
    await page.getByLabel('From', { exact: true }).selectOption('EUR');
    await page.getByLabel('To', { exact: true }).selectOption('GBP');
    await expect(page.locator('[data-cc-result]')).toHaveText(fmt2(1250.5 * rate('GBP')));
    await page.getByLabel('Amount', { exact: true }).fill('abc');
    await expect(toolError(page)).toHaveText('Type the amount as a number, for example 250 or 1,250.50.');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('currency converter explains when rates cannot load', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await page.route('**/engines/rates/**', (r) => r.fulfill({ status: 404, body: 'Not found' }));
    await openTool(page, 'currency-converter');
    await expect(toolError(page)).toHaveText('Could not load the exchange rates. Check your connection and reload the page.');
    await expect(page.getByLabel('Amount', { exact: true })).toBeDisabled();
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  for (const slug of PLAY_SLUGS) {
    test(`${slug} passes axe`, async ({ page }) => {
      const errors = watchErrors(page);
      const external = watchExternal(page);
      await openTool(page, slug);
      if (slug === 'currency-converter') await expect(page.locator('[data-rates-date]')).not.toBeEmpty();
      await expectNoA11yViolations(page);
      expect(errors).toEqual([]);
      expect(external).toEqual([]);
    });
  }
});
