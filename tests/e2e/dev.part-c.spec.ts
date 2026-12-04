import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, watchErrors, toolError, expectNoHorizontalScroll, watchExternal } from './helpers';

const F = (name: string) => fixture(`dev/${name}`);

async function start(page: Page, slug: string) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  await openTool(page, slug);
  return { errors, external };
}

/**
 * The dev server fully reloads open pages whenever a tool folder is added, which wipes typed input.
 * Each step re-applies its input until its result shows, so a reload mid-test does not fail it.
 */
async function step(fn: () => Promise<void>) {
  await expect(fn).toPass({ timeout: 45_000, intervals: [300, 1000] });
}
const T = { timeout: 6000 };

function clean({ errors, external }: { errors: string[]; external: string[] }) {
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
}

test.describe('dev: regex-tester', () => {
  test('highlights matches, lists groups and replaces @mobile', async ({ page }) => {
    const w = await start(page, 'regex-tester');
    await step(async () => {
      await page.getByLabel('Pattern', { exact: true }).fill('(?<user>\\w+)@(\\w+)\\.com');
      await page.getByLabel('Test text').fill('a@b.com, cc@dd.com');
      await page.getByLabel('Replace with (optional)').fill('$<user> at $2');
      await expect(page.locator('.rx-status')).toHaveText('2 matches, 2 groups', T);
      const marks = page.getByRole('region', { name: 'Text with matches highlighted' }).locator('mark');
      await expect(marks).toHaveText(['a@b.com', 'cc@dd.com'], T);
      const table = page.getByRole('table', { name: 'Matches and capture groups' });
      await expect(table).toContainText('1 (user)', T);
      await expect(table).toContainText('"cc"', T);
      await expect(page.getByLabel('After replace')).toHaveValue('a at b, cc at dd', T);
      await expect(page.getByRole('list', { name: 'Pattern explanation' })).toContainText('start of group 1, named user', T);
    });
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('bad pattern and runaway backtracking are reported', async ({ page, browserName }) => {
    const w = await start(page, 'regex-tester');
    await step(async () => {
      await page.getByLabel('Pattern', { exact: true }).fill('(');
      await expect(toolError(page)).toContainText('This pattern is not valid', T);
    });
    await step(async () => {
      await page.getByLabel('Test text').fill(`${'a'.repeat(40)}!`);
      await page.getByLabel('Pattern', { exact: true }).fill('(a+)+$');
      // WebKit's engine gives up on runaway backtracking by itself and reports no match, so only Blink needs the stop.
      if (browserName === 'webkit') await expect(page.locator('.rx-status')).toHaveText('No matches.', T);
      else await expect(toolError(page)).toContainText('took longer than 1 second', T);
    });
    await step(async () => {
      await page.getByLabel('Test text').fill(`${'a'.repeat(40)}!`);
      await page.getByLabel('Pattern', { exact: true }).fill('a+');
      await expect(toolError(page)).toBeHidden(T);
      await expect(page.locator('.rx-status')).toHaveText('1 match, 0 groups', T);
    });
    clean(w);
  });
});

test.describe('dev: cron-explainer', () => {
  test.use({ timezoneId: 'UTC', locale: 'en-US' });
  test('explains and lists next runs @mobile', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-01-01T10:07:30Z'));
    const w = await start(page, 'cron-explainer');
    const runs = page.getByRole('list', { name: 'Next five run times' }).locator('li');
    await step(async () => {
      await page.getByLabel('Cron expression').fill('0 0 13 * 5');
      await expect(page.locator('.ce-desc')).toHaveText('At 12:00 AM, on day 13 of the month, and on Friday', T);
      await expect(runs).toHaveCount(5, T);
      await expect(runs.nth(0)).toContainText('Jan 2, 2026', T);
      await expect(runs.nth(2)).toContainText('Jan 13, 2026', T);
      await expect(page.getByText('Times in your time zone: UTC.')).toBeVisible(T);
    });
    await step(async () => {
      await page.getByRole('checkbox', { name: '24-hour clock' }).check();
      await page.getByLabel('Cron expression').fill('0 9 * * MON-FRI');
      await expect(page.locator('.ce-desc')).toHaveText('At 09:00, Monday through Friday', T);
      await expect(runs.nth(0)).toContainText('Jan 2, 2026', T);
      await expect(runs.nth(0)).toContainText('09:00', T);
    });
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('wrong field count is explained', async ({ page }) => {
    const w = await start(page, 'cron-explainer');
    await step(async () => {
      await page.getByLabel('Cron expression').fill('* * *');
      await expect(toolError(page)).toHaveText('Expected 5 fields (minute, hour, day of month, month, day of week) or 6 with seconds first, but found 3.', T);
    });
    await step(async () => {
      await page.getByLabel('Cron expression').fill('61 * * * *');
      await expect(toolError(page)).toHaveText('Minute must be between 0 and 59, found 61.', T);
    });
    clean(w);
  });
});

test.describe('dev: sql-formatter', () => {
  test('formats SQL with upper keywords', async ({ page }) => {
    const w = await start(page, 'sql-formatter');
    const out = page.getByLabel('Formatted SQL');
    await step(async () => {
      await page.getByLabel('SQL input').fill('select a, b from t where x=1');
      await expect(out).toHaveValue('SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 1', T);
    });
    await step(async () => {
      await page.getByLabel('SQL input').fill('select a, b from t where x=1');
      await page.getByLabel('Keywords').selectOption('lower');
      await expect(out).toHaveValue('select\n  a,\n  b\nfrom\n  t\nwhere\n  x = 1', T);
      const [dl] = await Promise.all([page.waitForEvent('download', T), page.getByRole('button', { name: 'Download' }).click(T)]);
      expect(dl.suggestedFilename()).toBe('query.formatted.sql');
    });
    clean(w);
  });

  test('unclosed quote is reported', async ({ page }) => {
    const w = await start(page, 'sql-formatter');
    await step(async () => {
      await page.getByLabel('SQL input').fill("select 'abc from t");
      await expect(toolError(page)).toHaveText("Could not read this SQL at line 1, column 8, near 'abc from. Check that every quote is closed.", T);
    });
    clean(w);
  });
});

test.describe('dev: code-formatter', () => {
  test('formats JavaScript and CSS', async ({ page }) => {
    const w = await start(page, 'code-formatter');
    const out = page.getByLabel('Formatted code');
    await step(async () => {
      await page.getByLabel('Code input').fill('const a={b:1,c:[1,2]};function f(x){return x*2}');
      await expect(out).toHaveValue('const a = { b: 1, c: [1, 2] };\nfunction f(x) {\n  return x * 2;\n}\n', { timeout: 15_000 });
    });
    await step(async () => {
      await page.getByLabel('Language').selectOption('css');
      await page.getByLabel('Code input').fill('a{color:red;margin:0 auto}');
      await expect(out).toHaveValue('a {\n  color: red;\n  margin: 0 auto;\n}\n', { timeout: 15_000 });
    });
    clean(w);
  });

  test('syntax error names the line', async ({ page }) => {
    const w = await start(page, 'code-formatter');
    await step(async () => {
      await page.getByLabel('Code input').fill('const a = {\n  b: 1,\n  c: ;\n}');
      await expect(toolError(page)).toHaveText('This is not valid JavaScript. Line 3, column 6: Unexpected token.', { timeout: 15_000 });
    });
    clean(w);
  });
});

test.describe('dev: code-minifier', () => {
  test('minifies JavaScript, CSS and HTML with sizes', async ({ page }) => {
    const w = await start(page, 'code-minifier');
    const out = page.getByLabel('Minified code');
    await step(async () => {
      await page.getByLabel('Code input').fill('function add(first, second) {\n  // sum\n  return first + second;\n}\nconsole.log(add(1, 2));');
      await expect(out).toHaveValue(/^function add\((\w),(\w)\)\{return \1\+\2\}console\.log\(add\(1,2\)\);$/, { timeout: 15_000 });
      await expect(page.locator('.stat-row')).toContainText('Before', T);
      await expect(page.locator('.stat-row')).toContainText('smaller', T);
    });
    await step(async () => {
      await page.getByRole('button', { name: 'CSS', exact: true }).click();
      await page.getByLabel('Code input').fill('.a :hover , .b > .c {\n  color : red ;\n  width: calc(100% - 2px);\n}');
      await expect(out).toHaveValue('.a :hover,.b>.c{color:red;width:calc(100% - 2px)}', T);
    });
    await step(async () => {
      await page.getByRole('button', { name: 'HTML', exact: true }).click();
      await page.getByLabel('Code input').fill('<ul>\n  <li> One </li>\n  <!-- x -->\n  <li>Two</li>\n</ul>\n<pre>  a  b </pre>');
      await expect(out).toHaveValue('<ul><li>One</li><li>Two</li></ul><pre>  a  b </pre>', T);
    });
    clean(w);
  });

  test('broken JavaScript is reported', async ({ page }) => {
    const w = await start(page, 'code-minifier');
    await step(async () => {
      await page.getByLabel('Code input').fill('let a = ;');
      await expect(toolError(page)).toHaveText('This JavaScript could not be parsed at line 1, column 9: Unexpected token: punc (;).', { timeout: 15_000 });
    });
    clean(w);
  });
});

test.describe('dev: curl-to-fetch', () => {
  test('converts a JSON request @mobile', async ({ page }) => {
    const w = await start(page, 'curl-to-fetch');
    await step(async () => {
      await page.getByLabel('curl command').fill(`curl --json '{"a":1}' https://x.test`);
      await expect(page.getByLabel('JavaScript fetch()')).toHaveValue(`const response = await fetch('https://x.test', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  },
  body: JSON.stringify({
    "a": 1
  }),
});
const text = await response.text();
console.log(response.status, text);`, T);
      await expect(page.getByLabel('Python requests')).toHaveValue(`import requests

headers = {
    'Accept': 'application/json',
}

json_data = {
    'a': 1,
}

response = requests.post('https://x.test', headers=headers, json=json_data)
print(response.status_code)
print(response.text)`, T);
    });
    await step(async () => {
      await page.getByRole('button', { name: 'Try an example' }).click();
      await expect(page.getByRole('list', { name: 'Notes' })).toContainText('--compressed needs nothing extra', T);
    });
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('not a curl command', async ({ page }) => {
    const w = await start(page, 'curl-to-fetch');
    await step(async () => {
      await page.getByLabel('curl command').fill('wget https://x.test');
      await expect(toolError(page)).toHaveText('Expected a command that starts with curl, but it starts with "wget".', T);
    });
    await step(async () => {
      await page.getByLabel('curl command').fill("curl -H 'X: 1");
      await expect(toolError(page)).toHaveText('A single quote is never closed. Check the quotes in your command.', T);
    });
    clean(w);
  });
});

test.describe('dev: env-diff', () => {
  test('compares two files with values masked', async ({ page }) => {
    const w = await start(page, 'env-diff');
    const out = page.getByLabel('Differences as text');
    await step(async () => {
      const inputs = page.locator('[data-tool-root] input[type=file]');
      await inputs.nth(0).setInputFiles(F('a.env'));
      await inputs.nth(1).setInputFiles(F('b.env'));
      await expect(out).toHaveValue('~ DEBUG: •••• (4 chars) -> ••••• (5 chars)\n- API_KEY = •••••• (6 chars)\n+ SENTRY_DSN = •••••••• (25 chars)', T);
      await expect(page.getByText('abc123')).toHaveCount(0);
      await page.getByRole('checkbox', { name: 'Show values' }).check();
      await expect(out).toHaveValue('~ DEBUG: "true" -> "false"\n- API_KEY = "abc123"\n+ SENTRY_DSN = "https://example.invalid/1"', T);
      await expect(page.locator('.stat-row')).toContainText('1Added', T);
    });
    clean(w);
  });

  test('unclosed quote and binary file are reported', async ({ page }) => {
    const w = await start(page, 'env-diff');
    await step(async () => {
      await page.getByLabel('Left file (for example .env.example)').fill('A="open\nB=2');
      await expect(toolError(page)).toHaveText('Left file, line 1: the quoted value of A is never closed.', T);
    });
    await step(async () => {
      await drop(page, F('corrupt.json'));
      await expect(toolError(page)).toContainText('does not look like a text file', T);
    });
    clean(w);
  });
});

test.describe('dev: user-agent-parser', () => {
  test('starts with this browser and parses a pasted UA', async ({ page }) => {
    const w = await start(page, 'user-agent-parser');
    const ua = await page.evaluate(() => navigator.userAgent);
    await expect(page.getByLabel('User agent string')).toHaveValue(ua);
    await expect(page.locator('.ua-sum')).not.toHaveText('');
    await step(async () => {
      await page.getByLabel('User agent string').fill('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1');
      await expect(page.locator('.ua-sum')).toHaveText('Mobile Safari 17 on iOS 17.5, mobile', T);
      await expect(page.getByLabel('Details as JSON')).toHaveValue(/"name": "iOS",\s+"version": "17.5"/, T);
    });
    await step(async () => {
      await page.getByLabel('User agent string').fill('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
      await expect(page.locator('.ua-sum')).toHaveText('Googlebot 2, an automated crawlerBOT', T);
    });
    clean(w);
  });

  test('unknown text is explained', async ({ page }) => {
    const w = await start(page, 'user-agent-parser');
    await step(async () => {
      await page.getByLabel('User agent string').fill('hello world');
      await expect(toolError(page)).toContainText('No browser, system or device could be recognised', T);
    });
    clean(w);
  });
});
