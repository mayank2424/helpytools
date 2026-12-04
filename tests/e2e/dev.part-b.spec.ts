import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, watchErrors, toolError, expectNoHorizontalScroll, watchExternal, readDownload } from './helpers';

const F = (name: string) => fixture(`dev/${name}`);

async function start(page: Page, slug: string) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  await openTool(page, slug);
  return { errors, external };
}

function clean({ errors, external }: { errors: string[]; external: string[] }) {
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
}

const out = (page: Page, label: string) => page.locator(`output[aria-label="${label}"]`);
const HELLO = {
  md5: '41a469f5c0ed0619a1c3ff538d094aef',
  sha1: '16b3fcd989f62e79391e47fce49e7174b70b1028',
  sha256: 'f393336c9e6cdc2307dd33bd775825202a68f607a3e38d2ae72c13500c2e09f9',
  crc32: '394b3c68',
};

test.describe('dev: hash-generator', () => {
  test('hashes text live with known vectors @mobile', async ({ page }) => {
    const w = await start(page, 'hash-generator');
    await page.getByLabel('Text to hash').fill('abc');
    await expect(out(page, 'MD5')).toHaveText('900150983cd24fb0d6963f7d28e17f72');
    await expect(out(page, 'SHA-1')).toHaveText('a9993e364706816aba3e25717850c26c9cd0d89d');
    await expect(out(page, 'SHA-256')).toHaveText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    await expect(out(page, 'SHA-512')).toHaveText(/^ddaf35a193617aba/);
    await expect(out(page, 'CRC32')).toHaveText('352441c2');
    await page.getByText('Uppercase', { exact: true }).click();
    await expect(out(page, 'MD5')).toHaveText('900150983CD24FB0D6963F7D28E17F72');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('hashes a file in a worker and downloads checksums', async ({ page }) => {
    const w = await start(page, 'hash-generator');
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await drop(page, F('b-hello.txt'));
    const panel = page.getByRole('region', { name: 'Hashes of b-hello.txt' });
    await expect(panel.locator('output[aria-label="MD5"]')).toHaveText(HELLO.md5);
    await expect(panel.locator('output[aria-label="SHA-256"]')).toHaveText(HELLO.sha256);
    await expect(panel.locator('output[aria-label="CRC32"]')).toHaveText(HELLO.crc32);
    await expect(page.locator('[data-tool-statement]')).toContainText('HASH STATEMENT', { ignoreCase: true });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download checksums' }).click()]);
    expect(dl.suggestedFilename()).toBe('b-hello.txt.checksums.txt');
    const text = (await readDownload(dl)).toString();
    expect(text).toContain(`# SHA-256\n${HELLO.sha256}  b-hello.txt\n`);
    clean(w);
  });

  test('asks for an algorithm when none is picked', async ({ page }) => {
    const w = await start(page, 'hash-generator');
    for (const a of ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512', 'CRC32']) await page.getByRole('checkbox', { name: a, exact: true }).uncheck();
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await drop(page, F('b-hello.txt'));
    await expect(toolError(page)).toHaveText('Pick at least one algorithm.');
    clean(w);
  });
});

test.describe('dev: checksum-verifier', () => {
  test('matches, then reports a mismatch with its position @mobile', async ({ page }) => {
    const w = await start(page, 'checksum-verifier');
    await drop(page, F('b-hello.txt'));
    await page.getByLabel('Expected checksum').fill(HELLO.sha256.toUpperCase());
    await expect(page.locator('.cv-verdict')).toContainText('Match');
    await expect(page.locator('#cv-detect')).toHaveText('Detected SHA-256 (64 hex characters).');
    await expect(page.locator('.cv-verdict')).toContainText('b-hello.txt has exactly this SHA-256 checksum. The file is intact.');
    await page.getByLabel('Expected checksum').fill(`${HELLO.sha256.slice(0, 10)}0${HELLO.sha256.slice(11)}`);
    await expect(page.locator('.cv-verdict')).toContainText('No match');
    await expect(page.locator('.cv-verdict')).toContainText('The first difference is at character 11.');
    await expect(page.locator('[data-tool-statement]')).toContainText('NO MATCH');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('base64, MD5 and a SHA256SUMS list are understood', async ({ page }) => {
    const w = await start(page, 'checksum-verifier');
    await drop(page, F('b-hello.txt'));
    await page.getByLabel('Expected checksum').fill('85MzbJ5s3CMH3TO9d1glICpo9gej440q5ywTUAwuCfk=');
    await expect(page.locator('#cv-detect')).toHaveText('Detected SHA-256 (64 hex characters, decoded from base64).');
    await expect(page.locator('.cv-verdict')).toContainText('Match');
    await page.getByLabel('Expected checksum').fill(HELLO.md5);
    await expect(page.locator('.cv-verdict')).toContainText('MD5 checksum. The file is intact.');
    await page.locator('label', { hasText: 'Open checksum file' }).locator('input[type=file]').setInputFiles(F('b-SHA256SUMS.txt'));
    await expect(page.locator('.cv-verdict')).toContainText('SHA-256 checksum. The file is intact.');
    clean(w);
  });

  test('try an example, and explain a bad hash', async ({ page }) => {
    const w = await start(page, 'checksum-verifier');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('.cv-verdict')).toContainText('Match');
    await page.getByLabel('Expected checksum').fill('abc123');
    await expect(toolError(page)).toHaveText('A hash with 6 hex characters does not match any supported algorithm: MD5 (32), SHA-1 (40), SHA-256 (64), SHA-384 (96), SHA-512 (128), CRC32 (8). Check that you copied all of it.');
    await expect(page.locator('.cv-verdict')).toBeHidden();
    clean(w);
  });
});

test.describe('dev: uuid-generator', () => {
  test('generates v4, sorted v7 and ULID lists @mobile', async ({ page }) => {
    const w = await start(page, 'uuid-generator');
    const ids = page.getByLabel('Generated IDs');
    await expect(ids).toHaveValue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    await page.getByRole('button', { name: 'UUID v7' }).click();
    await page.getByLabel('How many (1 to 1000)').fill('5');
    await expect.poll(async () => (await ids.inputValue()).split('\n').length).toBe(5);
    const v7 = (await ids.inputValue()).split('\n');
    v7.forEach((u) => expect(u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));
    expect([...v7].sort()).toEqual(v7);
    const ms = parseInt(v7[0].replace(/-/g, '').slice(0, 12), 16);
    expect(Math.abs(ms - Date.now())).toBeLessThan(60_000);
    await page.getByRole('button', { name: 'ULID' }).click();
    await expect.poll(async () => (await ids.inputValue()).split('\n').every((u) => /^[0-9A-HJKMNP-TV-Z]{26}$/.test(u))).toBe(true);
    await page.getByRole('checkbox', { name: 'Uppercase' }).uncheck();
    await page.getByRole('button', { name: 'UUID v4' }).click();
    await page.getByRole('checkbox', { name: 'Hyphens' }).uncheck();
    await expect.poll(async () => (await ids.inputValue()).split('\n').every((u) => /^[0-9a-f]{32}$/.test(u))).toBe(true);
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('decodes a v7 UUID and rejects bad input', async ({ page }) => {
    const w = await start(page, 'uuid-generator');
    await page.getByLabel('UUID or ULID', { exact: true }).fill('017f22e2-79b0-7cc3-98c4-dc0c0c07398f');
    const dl = page.getByRole('region', { name: 'Decode a UUID or ULID' }).locator('dl');
    await expect(dl).toContainText('UUID version 7');
    await expect(dl).toContainText('2022-02-22T19:22:22.000Z');
    await page.getByLabel('UUID or ULID', { exact: true }).fill('hello');
    await expect(dl).toContainText('That is not a UUID or ULID.');
    await page.getByLabel('How many (1 to 1000)').fill('0');
    await expect(toolError(page)).toHaveText('Enter how many to generate, a whole number from 1 to 1000.');
    clean(w);
  });
});

test.describe('dev: password-generator', () => {
  test('passwords honour length and sets, with a strength in bits', async ({ page }) => {
    const w = await start(page, 'password-generator');
    const main = page.locator('output[aria-label="Generated password"]');
    await expect(main).toHaveText(/^.{20}$/);
    const pw = (await main.textContent())!;
    expect(pw).toMatch(/[a-z]/); expect(pw).toMatch(/[A-Z]/); expect(pw).toMatch(/[0-9]/); expect(pw).toMatch(/[^A-Za-z0-9]/);
    await expect(page.locator('.pw-strength')).toHaveText('Very strong: about 130 bits (20 characters from a pool of 90).');
    for (const n of ['Lowercase a to z', 'Uppercase A to Z', 'Symbols !#$%']) await page.getByRole('checkbox', { name: n }).uncheck();
    await page.getByLabel('Length in characters').fill('8');
    await expect(main).toHaveText(/^[0-9]{8}$/);
    await expect(page.locator('.pw-strength')).toHaveText('Weak: about 27 bits (8 characters from a pool of 10).');
    await page.getByLabel('How many').selectOption('5');
    await expect.poll(async () => (await page.getByLabel('All generated').inputValue()).split('\n').filter((l) => /^[0-9]{8}$/.test(l)).length).toBe(5);
    clean(w);
  });

  test('passphrases from the bundled word list @mobile', async ({ page }) => {
    const w = await start(page, 'password-generator');
    await page.getByRole('button', { name: 'Passphrase' }).click();
    const main = page.locator('output[aria-label="Generated password"]');
    await expect(main).toHaveText(/^[a-z]{4,6}(-[a-z]{4,6}){5}$/);
    await expect(page.locator('.pw-strength')).toHaveText('Strong: about 78 bits (6 words from a list of 7,776).');
    await page.getByRole('checkbox', { name: 'Capitalize words' }).check();
    await page.getByLabel('Separator').selectOption(' ');
    await expect(main).toHaveText(/^[A-Z][a-z]{3,5}( [A-Z][a-z]{3,5}){5}$/);
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('explains an impossible setting', async ({ page }) => {
    const w = await start(page, 'password-generator');
    for (const n of ['Lowercase a to z', 'Uppercase A to Z', 'Digits 0 to 9', 'Symbols !#$%']) await page.getByRole('checkbox', { name: n }).uncheck();
    await expect(toolError(page)).toHaveText('Pick at least one kind of character: lowercase, uppercase, digits or symbols.');
    await page.getByRole('checkbox', { name: 'Digits 0 to 9' }).check();
    await page.getByLabel('Length in characters').fill('300');
    await expect(toolError(page)).toHaveText('Length must be a whole number from 4 to 128.');
    clean(w);
  });
});

test.describe('dev: chmod-calculator', () => {
  test('octal, symbolic and checkboxes stay in sync @mobile', async ({ page }) => {
    const w = await start(page, 'chmod-calculator');
    await page.getByLabel('Octal', { exact: true }).fill('755');
    await expect(page.getByLabel('Symbolic', { exact: true })).toHaveValue('rwxr-xr-x');
    await expect(out(page, 'chmod with octal')).toHaveText('chmod 755 file');
    await expect(out(page, 'chmod with symbols')).toHaveText('chmod u=rwx,g=rx,o=rx file');
    await expect(page.getByRole('checkbox', { name: 'group write' })).not.toBeChecked();
    await page.getByRole('checkbox', { name: 'group write' }).check();
    await expect(page.getByLabel('Octal', { exact: true })).toHaveValue('775');
    await page.getByLabel('Symbolic', { exact: true }).fill('-rwsr-xr-t');
    await expect(page.getByLabel('Octal', { exact: true })).toHaveValue('5755');
    await expect(out(page, 'ls -l shows')).toHaveText('-rwsr-xr-t');
    await page.getByLabel('File name for the command').fill('my script.sh');
    await expect(out(page, 'chmod with octal')).toHaveText("chmod 5755 'my script.sh'");
    await expect(page.locator('.cm-explain')).toContainText('Sticky bit');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('rejects a bad octal mode', async ({ page }) => {
    const w = await start(page, 'chmod-calculator');
    await page.getByLabel('Octal', { exact: true }).fill('789');
    await expect(toolError(page)).toHaveText('An octal mode has 3 or 4 digits from 0 to 7, like 755 or 2775.');
    await page.getByLabel('Symbolic', { exact: true }).fill('rwz');
    await expect(toolError(page)).toHaveText('A symbolic mode has 9 characters like rwxr-xr-x (r, w, x or -, with s or t for special bits).');
    clean(w);
  });
});

test.describe('dev: cidr-calculator', () => {
  test('IPv4 and IPv6 subnets @mobile', async ({ page }) => {
    const w = await start(page, 'cidr-calculator');
    const ip = page.getByLabel('IP address with prefix or mask');
    await ip.fill('192.168.1.130/26');
    await expect(out(page, 'Network address')).toHaveText('192.168.1.128');
    await expect(out(page, 'Broadcast address')).toHaveText('192.168.1.191');
    await expect(out(page, 'First usable host')).toHaveText('192.168.1.129');
    await expect(out(page, 'Last usable host')).toHaveText('192.168.1.190');
    await expect(out(page, 'Netmask')).toHaveText('255.255.255.192');
    await expect(out(page, 'Wildcard mask')).toHaveText('0.0.0.63');
    await expect(page.locator('.stat').first()).toContainText('62');
    await ip.fill('10.0.0.1/31');
    await expect(page.locator('[data-tool-root] .notice')).toContainText('point-to-point');
    await ip.fill('2001:db8::/32');
    await expect(out(page, 'Last address')).toHaveText('2001:db8:ffff:ffff:ffff:ffff:ffff:ffff');
    await expect(out(page, 'Address count')).toHaveText('79,228,162,514,264,337,593,543,950,336');
    await expect(out(page, 'Address type')).toHaveText('Documentation (RFC 3849)');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('explains a bad address', async ({ page }) => {
    const w = await start(page, 'cidr-calculator');
    await page.getByLabel('IP address with prefix or mask').fill('300.1.1.1/24');
    await expect(toolError(page)).toHaveText('300 is too big for an IPv4 part. Each part must be 0 to 255.');
    await page.getByLabel('IP address with prefix or mask').fill('10.0.0.0 255.0.255.0');
    await expect(toolError(page)).toHaveText('255.0.255.0 is not a valid subnet mask: its 1 bits must all come first, like 255.255.255.0.');
    clean(w);
  });
});

test.describe('dev: semver-checker', () => {
  test('checks versions against a range with reasons', async ({ page }) => {
    const w = await start(page, 'semver-checker');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('.sv-range')).toHaveText('>=1.2.3 <2.0.0-0 || >=2.5.0');
    await expect(page.locator('.stat').first()).toContainText('3 of 6');
    await expect(page.locator('.stat').nth(1)).toContainText('2.5.1');
    const row = (v: string) => page.locator('tbody tr', { has: page.locator('td', { hasText: new RegExp(`^${v.replace(/\./g, '\\.')}$`) }) });
    await expect(row('2.0.0')).toContainText('Does not');
    await expect(row('1.10.0-beta.1')).toContainText('is a prerelease');
    await page.getByRole('checkbox', { name: 'Include prereleases' }).check();
    await expect(row('1.10.0-beta.1')).toContainText('Satisfies');
    clean(w);
  });

  test('reports an invalid range or version', async ({ page }) => {
    const w = await start(page, 'semver-checker');
    await page.getByLabel('Range').fill('>=banana');
    await expect(toolError(page)).toHaveText('The range is not valid: "banana" is not a version or version pattern. Use forms like 1.2.3, 1.2, 1.x or *.');
    await page.getByLabel('Range').fill('^1.0.0');
    await page.getByLabel('Versions to test').fill('1.2');
    await expect(toolError(page)).toHaveText('1.2 is not a full version. Write all three parts, like 1.2.0.');
    clean(w);
  });
});
