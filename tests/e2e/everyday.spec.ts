import { test, expect, type Page } from '@playwright/test';
import { openTool, downloadResult, readDownload, watchErrors, watchExternal, toolError, expectNoA11yViolations, expectNoHorizontalScroll } from './helpers';

const CALC_SLUGS = [
  'unit-converter', 'time-zone-converter', 'meeting-planner', 'world-clock', 'date-difference', 'age-calculator', 'add-days-to-date',
  'percentage-calculator', 'tip-calculator', 'loan-calculator', 'discount-calculator', 'number-to-words', 'roman-numerals', 'calendar-event-generator',
];

/** Start watching for console errors and third party requests; call the returned check at the end. */
function guard(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return () => { expect(errors).toEqual([]); expect(external).toEqual([]); };
}

test.describe('everyday calculators and dates', () => {
  test.use({ timezoneId: 'Europe/London', locale: 'en-GB' });

  test('unit converter: exact factors, data sizes, bad input @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'unit-converter');
    await expect(page.locator('[data-uc-result]')).toHaveText('6.213711922');
    await page.getByRole('button', { name: 'Data size' }).click();
    await page.locator('[data-uc-from]').selectOption('GB');
    await page.locator('[data-uc-to]').selectOption('GiB');
    await page.locator('[data-uc-value]').fill('500');
    await expect(page.locator('[data-uc-result]')).toHaveText('465.6612873');
    await page.getByRole('button', { name: 'Temperature' }).click();
    await expect(page.locator('[data-uc-result]')).toHaveText('98.6');
    await page.locator('[data-uc-value]').fill('-300');
    await expect(toolError(page)).toContainText('below absolute zero');
    await page.locator('[data-uc-value]').fill('abc');
    await expect(toolError(page)).toContainText('Type a number');
    await page.locator('[data-uc-value]').fill('100');
    await expect(toolError(page)).toBeHidden();
    await expect(page.locator('[data-uc-result]')).toHaveText('212');
    await expectNoHorizontalScroll(page);
    done();
  });

  test('time zone converter: DST aware rows, add a city, bad search @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'time-zone-converter');
    await page.locator('[data-tz-source]').selectOption('America/New_York');
    await page.locator('[data-tz-when]').fill('2026-12-02T09:00');
    const row = (z: string) => page.locator(`[data-zone="${z}"]`);
    await expect(row('Asia/Kolkata').locator('[data-tz-time]')).toHaveText('19:30');
    await expect(row('Asia/Tokyo').locator('[data-tz-time]')).toHaveText('23:00');
    await expect(row('Europe/London').locator('[data-tz-time]')).toHaveText('14:00');
    await expect(row('UTC').locator('[data-tz-day]')).toHaveText('Wed 2 Dec 2026');
    await page.locator('[data-zone-search]').fill('Sydney');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(row('Australia/Sydney').locator('[data-tz-time]')).toHaveText('01:00');
    await expect(row('Australia/Sydney')).toContainText('next day');
    await expect(row('Australia/Sydney').locator('[data-tz-dst]')).toHaveAttribute('data-tz-dst', 'on');
    // Summer in New York: offset follows DST.
    await page.locator('[data-tz-when]').fill('2026-07-01T09:00');
    await expect(row('Europe/London').locator('[data-tz-time]')).toHaveText('14:00');
    await expect(row('Asia/Kolkata').locator('[data-tz-time]')).toHaveText('18:30');
    await page.locator('[data-zone-search]').fill('zzzzqq');
    await page.keyboard.press('Enter');
    await expect(toolError(page)).toContainText('No city or time zone matches');
    await page.getByRole('button', { name: 'Remove Tokyo' }).click();
    await expect(row('Asia/Tokyo')).toHaveCount(0);
    await expectNoHorizontalScroll(page);
    done();
  });

  test('meeting planner: overlap grid and summary @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'meeting-planner');
    await page.locator('[data-mp-date]').fill('2026-12-02');
    await expect(page.locator('[data-mp-best]')).toHaveText('No hour works for everyone');
    await page.getByRole('button', { name: 'Remove Kolkata' }).click();
    await expect(page.locator('[data-mp-best]')).toHaveText('14:00 to 17:00 London');
    await expect(page.locator('[data-mp-summary]')).toHaveText('Meeting times for Wed 2 Dec 2026 (London)\nWorking hours 09:00 to 17:00, weekdays only\nEveryone is in working hours:\n- 14:00 to 17:00 London = 09:00 to 12:00 New York');
    await expect(page.locator('[data-mp-grid] tbody tr.is-all')).toHaveCount(3);
    await page.locator('[data-mp-date]').fill('');
    await expect(toolError(page)).toContainText('Pick a valid date');
    await expectNoHorizontalScroll(page);
    done();
  });

  test('world clock: live times, saved list, bad city', async ({ page }) => {
    const done = guard(page);
    await page.clock.setFixedTime(new Date('2026-12-02T23:30:05Z'));
    await openTool(page, 'world-clock');
    const card = (z: string) => page.locator(`[data-zone="${z}"]`);
    await expect(card('Asia/Tokyo').locator('[data-wc-time]')).toHaveText('08:3005');
    await expect(card('Asia/Tokyo')).toContainText('Thu 3 Dec 2026, tomorrow');
    await expect(card('America/New_York').locator('[data-wc-time]')).toHaveText('18:3005');
    await expect(page.locator('[data-wc-here]')).toHaveText('23:30:05');
    await page.locator('[data-zone-search]').fill('Sydney');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(card('Australia/Sydney')).toContainText('DST on');
    await page.getByRole('button', { name: 'Remove Tokyo' }).click();
    await page.reload();
    await expect(card('Australia/Sydney')).toBeVisible();
    await expect(card('Asia/Tokyo')).toHaveCount(0);
    await page.locator('[data-zone-search]').fill('qqqzzz');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(toolError(page)).toContainText('No city or time zone matches');
    done();
  });

  test('date difference: days, calendar breakdown, business days, bad holiday', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'date-difference');
    await page.locator('[data-dd-start]').fill('2026-01-15');
    await page.locator('[data-dd-end]').fill('2026-12-25');
    await expect(page.locator('[data-dd-days]')).toHaveText('344');
    await expect(page.locator('[data-dd-ymd]')).toHaveText('11 months and 10 days');
    await expect(page.locator('[data-dd-stat="business"]')).toHaveText('246');
    await expect(page.locator('[data-dd-stat="weeks"]')).toHaveText('49w 1d');
    await page.getByText('Skip holidays in business days').click();
    await page.locator('[data-dd-holidays]').fill('2026-12-24\n2026-12-25');
    await expect(page.locator('[data-dd-stat="business"]')).toHaveText('245');
    await page.locator('[data-dd-holidays]').fill('next tuesday');
    await expect(toolError(page)).toContainText('is not a date');
    done();
  });

  test('age calculator: exact age, weekday, next birthday, future birth date', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'age-calculator');
    await page.locator('[data-age-birth]').fill('1990-06-15');
    await page.locator('[data-age-on]').fill('2026-12-02');
    await expect(page.locator('[data-age-years]')).toHaveText('36');
    await expect(page.locator('[data-age-exact]')).toHaveText('36 years, 5 months and 17 days old on Wednesday, 2 December 2026');
    await expect(page.locator('[data-age-born]')).toHaveText('a Friday (Friday, 15 June 1990)');
    await expect(page.locator('[data-age-next]')).toHaveText('Tuesday, 15 June 2027, turning 37, in 195 days');
    await expect(page.locator('[data-age-stat="days"]')).toHaveText('13,319');
    await page.locator('[data-age-birth]').fill('2030-01-01');
    await expect(toolError(page)).toContainText('after the age date');
    done();
  });

  test('add days to a date: month end clamp, business days, bad amount', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'add-days-to-date');
    await page.locator('[data-ad-start]').fill('2026-01-31');
    await page.locator('[data-ad-amount]').fill('1');
    await page.getByLabel('Unit').selectOption('months');
    await expect(page.locator('[data-ad-result]')).toHaveText('28 Feb 2026');
    await expect(page.locator('[data-ad-note]')).toContainText('moved to 28');
    await page.locator('[data-ad-start]').fill('2026-12-02');
    await page.locator('[data-ad-amount]').fill('10');
    await page.getByLabel('Unit').selectOption('business');
    await expect(page.locator('[data-ad-long]')).toHaveText('Wednesday, 16 December 2026');
    await page.getByRole('button', { name: 'Subtract' }).click();
    await expect(page.locator('[data-ad-long]')).toHaveText('Wednesday, 18 November 2026');
    await page.locator('[data-ad-amount]').fill('ten');
    await expect(toolError(page)).toContainText('whole number');
    done();
  });

  test('percentage calculator: every mode and divide by zero', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'percentage-calculator');
    await expect(page.locator('[data-pc-result="of"]')).toHaveText('12');
    await page.locator('[data-pc-a="of"]').fill('17.5');
    await page.locator('[data-pc-b="of"]').fill('240');
    await expect(page.locator('[data-pc-result="of"]')).toHaveText('42');
    await expect(page.locator('[data-pc-result="what"]')).toHaveText('25%');
    await expect(page.locator('[data-pc-result="change"]')).toHaveText('+25%');
    await expect(page.locator('[data-pc-result="whole"]')).toHaveText('80');
    await expect(page.locator('[data-pc-result="before"]')).toHaveText('100');
    await page.locator('[data-pc-a="change"]').fill('0');
    await expect(page.locator('[data-pc-result="change"]')).toHaveText('A change from 0 has no percentage.');
    await page.locator('[data-pc-a="what"]').fill('abc');
    await expect(page.locator('[data-pc-result="what"]')).toHaveText('Type numbers, for example 12.5');
    done();
  });

  test('tip calculator: split, rounding, statement, bad bill', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'tip-calculator');
    await expect(page.locator('[data-tip-per]')).toHaveText('$97.18');
    await expect(page.locator('[data-tip-stat="tip"]')).toHaveText('$12.68');
    await page.locator('[data-tip-people]').fill('3');
    await page.getByLabel('Rounding').selectOption('person');
    await expect(page.locator('[data-tip-per]')).toHaveText('$33.00');
    await expect(page.locator('[data-tip-stat="tip"]')).toHaveText('$14.50');
    await page.getByRole('button', { name: 'Print statement' }).click();
    const st = page.locator('[data-tool-statement]');
    await expect(st).toContainText('TIP STATEMENT', { ignoreCase: true });
    await expect(st).toContainText('$33.00');
    await page.locator('[data-tip-bill]').fill('lots');
    await expect(toolError(page)).toContainText('bill amount');
    done();
  });

  test('loan calculator: EMI, totals, schedule CSV, statement, bad rate @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'loan-calculator');
    await page.locator('[data-loan-amount]').fill('100000');
    await page.locator('[data-loan-rate]').fill('6');
    await page.locator('[data-loan-term]').fill('30');
    await page.locator('[data-loan-start]').fill('2027-01').catch(() => undefined);
    await expect(page.locator('[data-loan-payment]')).toHaveText('$599.55');
    await expect(page.locator('[data-loan-stat="interest"]')).toHaveText('$115,838.45');
    await expect(page.locator('[data-loan-stat="total"]')).toHaveText('$215,838.45');
    await expect(page.locator('[data-loan-stat="last"]')).toHaveText('$600.00');
    await expect(page.locator('[data-loan-table] tbody tr')).toHaveCount(30);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download CSV' }).click()]);
    expect(dl.suggestedFilename()).toBe('amortisation-schedule.csv');
    const lines = (await readDownload(dl)).toString().split('\r\n');
    expect(lines.length).toBe(362);
    expect(lines[1].replace(/^1,\d{4}-\d{2},/, '1,')).toBe('1,599.55,99.55,500.00,99900.45');
    expect(lines[360].endsWith(',600.00,597.01,2.99,0.00')).toBe(true);
    await page.getByRole('button', { name: 'Print statement' }).click();
    await expect(page.locator('[data-tool-statement]')).toContainText('$215,838.45');
    await page.getByRole('button', { name: /Example: 10 lakh/ }).click();
    await expect(page.locator('[data-loan-payment]')).toHaveText('₹8,678.23');
    await expect(page.locator('[data-loan-stat="interest"]')).toHaveText('₹10,82,776.63');
    await page.locator('[data-loan-rate]').fill('150');
    await expect(toolError(page)).toContainText('between 0 and 100');
    await expectNoHorizontalScroll(page);
    done();
  });

  test('discount calculator: stacked discounts and a bad percentage', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'discount-calculator');
    await expect(page.locator('[data-dc-final]')).toHaveText('$96.00');
    await page.getByRole('button', { name: /Example: 20% then 10%/ }).click();
    await expect(page.locator('[data-dc-final]')).toHaveText('$72.00');
    await expect(page.locator('[data-dc-stat="pct"]')).toHaveText('28%');
    await expect(page.locator('[data-dc-stat="save"]')).toHaveText('$28.00');
    await page.locator('[data-dc-tax]').fill('10');
    await expect(page.locator('[data-dc-final]')).toHaveText('$79.20');
    await page.locator('[data-dc-off]').first().fill('150');
    await expect(toolError(page)).toContainText('percentage from 0 to 100');
    done();
  });

  test('number to words: cheque wording, ordinals, Indian numbering, junk', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'number-to-words');
    await expect(page.locator('[data-nw-out="cheque"]')).toHaveText('Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Seventy Eight Paise Only');
    await expect(page.locator('[data-nw-out="indian"]')).toHaveText('One lakh twenty-three thousand four hundred fifty-six point seven eight');
    await page.locator('[data-nw-input]').fill('1234.56');
    await page.getByLabel('Currency').selectOption('USD');
    await expect(page.locator('[data-nw-out="cheque"]')).toHaveText('One Thousand Two Hundred Thirty-Four Dollars and Fifty-Six Cents Only');
    await page.getByRole('button', { name: 'Fraction (56/100)' }).click();
    await expect(page.locator('[data-nw-out="cheque"]')).toHaveText('One Thousand Two Hundred Thirty-Four and 56/100 Dollars');
    await page.locator('[data-nw-input]').fill('21');
    await expect(page.locator('[data-nw-out="ordinal"]')).toHaveText('Twenty-first');
    await expect(page.locator('[data-nw-out="cardinal"]')).toHaveText('Twenty-one');
    await page.locator('[data-nw-input]').fill('12abc');
    await expect(toolError(page)).toContainText('Type a number using digits');
    done();
  });

  test('roman numerals: both ways and a non standard numeral', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'roman-numerals');
    await page.locator('[data-rn-input]').fill('1994');
    await expect(page.locator('[data-rn-result]')).toHaveText('MCMXCIV');
    await page.locator('[data-rn-input]').fill('mmxxvi');
    await expect(page.locator('[data-rn-result]')).toHaveText('2026');
    await page.locator('[data-rn-input]').fill('IIII');
    await expect(toolError(page)).toHaveText('IIII is not a standard Roman numeral.');
    await expect(page.locator('[data-rn-suggest]')).toHaveText('Did you mean IV (4)?');
    await page.locator('[data-rn-input]').fill('4000');
    await expect(toolError(page)).toContainText('from 1 to 3999');
    done();
  });

  test('calendar event generator: .ics with time zone, Google link, end before start', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'calendar-event-generator');
    await page.locator('[data-ce-title]').fill('Launch review, part 2');
    await page.locator('[data-ce-location]').fill('Room 4; 2nd floor');
    await page.locator('[data-ce-sdate]').fill('2026-12-10');
    await page.locator('[data-ce-edate]').fill('2026-12-10');
    await page.locator('[data-ce-stime]').fill('10:00');
    await page.locator('[data-ce-etime]').fill('11:30');
    await page.locator('[data-ce-zone]').selectOption('America/New_York');
    await page.getByLabel('Reminder').selectOption('60');
    await expect(page.locator('[data-ce-when]')).toHaveText('Thursday, 10 December 2026, 10:00 to 11:30 (New York time)');
    const href = await page.locator('[data-ce-google]').getAttribute('href');
    expect(href).toBe('https://calendar.google.com/calendar/render?action=TEMPLATE&text=Launch+review%2C+part+2&dates=20261210T100000%2F20261210T113000&ctz=America%2FNew_York&location=Room+4%3B+2nd+floor');
    await page.locator('[data-ce-make]').click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('launch-review-part-2.ics');
    const ics = (await readDownload(dl)).toString();
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics).toContain('\r\nDTSTART;TZID=America/New_York:20261210T100000\r\nDTEND;TZID=America/New_York:20261210T113000\r\n');
    expect(ics).toContain('\r\nSUMMARY:Launch review\\, part 2\r\nLOCATION:Room 4\\; 2nd floor\r\n');
    expect(ics).toContain('\r\nTRIGGER:-PT1H\r\n');
    expect(ics).toContain('BEGIN:STANDARD\r\nDTSTART:20261101T020000\r\nTZOFFSETFROM:-0400\r\nTZOFFSETTO:-0500');
    expect(ics.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true);
    await expect(page.locator('[data-tool-statement]')).toContainText('CALENDAR EVENT STATEMENT', { ignoreCase: true });
    await page.locator('[data-ce-etime]').fill('09:00');
    await expect(toolError(page)).toContainText('must end after it starts');
    await expect(page.locator('[data-ce-make]')).toBeDisabled();
    done();
  });

  for (const slug of CALC_SLUGS) {
    test(`axe: ${slug}`, async ({ page }) => {
      const done = guard(page);
      await openTool(page, slug);
      await expectNoA11yViolations(page);
      done();
    });
  }
});
