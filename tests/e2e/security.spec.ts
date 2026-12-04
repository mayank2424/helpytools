import { test, expect, type Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

const F = (name: string) => fixture(`security/${name}`);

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

test.describe('security: text-encryption', () => {
  test('encrypts, rejects a wrong passphrase, decrypts @mobile', async ({ page }) => {
    const w = await start(page, 'text-encryption');
    await page.getByLabel('Text to encrypt').fill('Meet at noon, gate 4.');
    await page.getByLabel('Passphrase', { exact: true }).fill('tulip orbit canvas');
    await page.getByLabel('Passphrase again').fill('tulip orbit canvas');
    await page.getByRole('button', { name: 'Encrypt', exact: true }).last().click();
    const out = page.getByRole('textbox', { name: 'Encrypted text' });
    await expect(out).toHaveValue(/^Rk5FQw/, { timeout: 20_000 });
    const blob = await out.inputValue();
    await page.getByRole('group', { name: 'Mode' }).getByRole('button', { name: 'Decrypt' }).click();
    await page.getByLabel('Encrypted text').fill(blob);
    await page.getByLabel('Passphrase', { exact: true }).fill('tulip orbit');
    await page.getByRole('button', { name: 'Decrypt', exact: true }).last().click();
    await expect(toolError(page)).toContainText('Wrong passphrase', { timeout: 20_000 });
    await page.getByLabel('Passphrase', { exact: true }).fill('tulip orbit canvas');
    await page.getByRole('button', { name: 'Decrypt', exact: true }).last().click();
    await expect(page.getByRole('textbox', { name: 'Decrypted text' })).toHaveValue('Meet at noon, gate 4.', { timeout: 20_000 });
    await expect(toolError(page)).toBeHidden();
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('garbage and mismatched passphrases are explained', async ({ page }) => {
    const w = await start(page, 'text-encryption');
    await page.getByLabel('Text to encrypt').fill('hello');
    await page.getByLabel('Passphrase', { exact: true }).fill('one');
    await page.getByLabel('Passphrase again').fill('two');
    await page.getByRole('button', { name: 'Encrypt', exact: true }).last().click();
    await expect(toolError(page)).toHaveText('The two passphrases do not match.');
    await page.getByRole('group', { name: 'Mode' }).getByRole('button', { name: 'Decrypt' }).click();
    await page.getByLabel('Encrypted text').fill('this is not encrypted!');
    await page.getByLabel('Passphrase', { exact: true }).fill('one');
    await page.getByRole('button', { name: 'Decrypt', exact: true }).last().click();
    await expect(toolError(page)).toContainText('This is not valid base64');
    clean(w);
  });
});

test.describe('security: file-encryption', () => {
  test('encrypts a file to .fnenc and decrypts it back', async ({ page }, info) => {
    const w = await start(page, 'file-encryption');
    await drop(page, F('sample.env'));
    await page.getByLabel('Passphrase', { exact: true }).fill('river stone lamp');
    await page.getByLabel('Passphrase again').fill('river stone lamp');
    await page.getByRole('button', { name: 'Encrypt', exact: true }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('sample.env.fnenc');
    const enc = await readDownload(dl);
    expect(enc.subarray(0, 6)).toEqual(Buffer.from([0x46, 0x4e, 0x45, 0x43, 1, 2]));
    const encPath = info.outputPath('sample.env.fnenc');
    writeFileSync(encPath, enc);

    await openTool(page, 'file-encryption');
    await drop(page, encPath);
    await expect(page.getByText('This is an encrypted .fnenc file')).toBeVisible();
    await expect(page.getByLabel('Passphrase again')).toBeHidden();
    await page.getByLabel('Passphrase', { exact: true }).fill('river stone');
    await page.getByRole('button', { name: 'Decrypt', exact: true }).click();
    await expect(toolError(page)).toContainText('Wrong passphrase', { timeout: 20_000 });
    await page.getByLabel('Passphrase', { exact: true }).fill('river stone lamp');
    await page.getByRole('button', { name: 'Decrypt', exact: true }).click();
    const back = await downloadResult(page);
    expect(back.suggestedFilename()).toBe('sample.env');
    expect((await readDownload(back)).equals(readFileSync(F('sample.env')))).toBe(true);
    clean(w);
  });

  test('a cut short .fnenc file is refused', async ({ page }) => {
    const w = await start(page, 'file-encryption');
    await drop(page, F('corrupt.fnenc'));
    await page.getByLabel('Passphrase', { exact: true }).fill('anything');
    await page.getByRole('button', { name: 'Decrypt', exact: true }).click();
    await expect(toolError(page)).toContainText('cut short');
    clean(w);
  });
});

test.describe('security: password-strength', () => {
  test('common password is very weak, random one is very strong @mobile', async ({ page }) => {
    const w = await start(page, 'password-strength');
    const pw = page.getByLabel('Password', { exact: true });
    await pw.fill('P@ssw0rd');
    await expect(page.locator('#ps-verdict')).toHaveText('Very weak');
    await expect(page.getByText('on a list of the 10,000 most common passwords')).toBeVisible();
    await expect(page.getByRole('table')).toContainText('Offline, fast hash');
    await pw.fill('vQ7#mZ2!pL9xR4&k');
    await expect(page.locator('#ps-verdict')).toHaveText('Very strong');
    await expect(page.getByText('no pattern found')).toBeVisible();
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('keyboard walks and dates are spotted, empty input is calm', async ({ page }) => {
    const w = await start(page, 'password-strength');
    const pw = page.getByLabel('Password', { exact: true });
    await pw.fill('qazwsx14/07/1989');
    await expect(page.locator('.ps-parts')).toContainText('looks like a date');
    await pw.fill('');
    await expect(page.getByText('Type a password to see how strong it is.')).toBeVisible();
    await expect(toolError(page)).toBeHidden();
    clean(w);
  });
});

test.describe('security: passphrase-generator', () => {
  test('makes EFF word passphrases with entropy', async ({ page }) => {
    const w = await start(page, 'passphrase-generator');
    const out = page.getByLabel('Generated passphrase');
    await expect(out).toHaveText(/^[a-z]+(?:-[a-z]+){5,8}$/);
    await expect(page.locator('#pp-bits')).toContainText('About 77.5 bits');
    await page.getByLabel('Number of words').fill('4');
    await page.getByLabel('Separator').selectOption(' ');
    await page.getByLabel('Capitals').selectOption('first');
    await expect(out).toHaveText(/^[A-Z][a-z-]+(?: [A-Z][a-z-]+){3}$/);
    await expect(page.locator('#pp-bits')).toContainText('About 51.7 bits');
    await expect(page.getByRole('link', { name: 'CC BY 3.0 US' })).toBeVisible();
    clean(w);
  });

  test('no separator warns that word boundaries blur', async ({ page }) => {
    const w = await start(page, 'passphrase-generator');
    await page.getByLabel('Separator').selectOption('');
    await expect(page.locator('#pp-bits')).toContainText('word boundaries can blur');
    clean(w);
  });
});

test.describe('security: totp-generator', () => {
  test('RFC 6238 code from a secret, then from a QR image @mobile', async ({ page }) => {
    await page.clock.setFixedTime(new Date(59_000));
    const w = await start(page, 'totp-generator');
    await page.getByLabel('Secret key or otpauth:// link').fill('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    await page.getByLabel('Digits').selectOption('8');
    await expect(page.locator('#totp-code')).toHaveText('9428 7082');
    await expect(page.locator('#totp-left')).toHaveText('1 second left');
    await page.getByLabel('Secret key or otpauth:// link').fill('');
    await drop(page, F('totp-qr.png'));
    await expect(page.locator('.totp-who')).toHaveText('ACME: jane@example.com', { timeout: 20_000 });
    await expect(page.locator('#totp-code')).toHaveText('287 082');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('bad secrets and non 2FA QR codes are explained', async ({ page }) => {
    const w = await start(page, 'totp-generator');
    await page.getByLabel('Secret key or otpauth:// link').fill('ABC1!');
    await expect(toolError(page)).toContainText('not a base32 character');
    await drop(page, F('url-qr.png'));
    await expect(toolError(page)).toContainText('not a 2FA setup code', { timeout: 20_000 });
    clean(w);
  });
});

test.describe('security: secret-scanner', () => {
  test('finds keys in pasted text and redacts them', async ({ page }) => {
    const w = await start(page, 'secret-scanner');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('#ss-status')).toHaveText('Found 4 likely secrets (4 high confidence).');
    await expect(page.getByRole('table')).toContainText('AKIA************MPLE');
    const red = page.getByRole('textbox', { name: 'Redacted copy' });
    await expect(red).toHaveValue(/AWS_ACCESS_KEY_ID=\[REDACTED aws-access-key\]/);
    await expect(red).toHaveValue(/postgres:\/\/app:\[REDACTED url-password\]@db/);
    expect(await red.inputValue()).not.toContain('AKIAIOSFODNN7EXAMPLE');
    clean(w);
  });

  test('scans dropped files, skips binary ones and offers redacted copies', async ({ page }) => {
    const w = await start(page, 'secret-scanner');
    await drop(page, [F('sample.env'), F('binary.env')]);
    await expect(toolError(page)).toContainText('Skipped binary.env (not a text file)');
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('sample-redacted.env');
    const text = (await readDownload(dl)).toString('utf8');
    expect(text).toContain('GITHUB_TOKEN=[REDACTED github-token]');
    expect(text).toContain('LOG_LEVEL=debug');
    clean(w);
  });
});

test.describe('security: file-privacy-check', () => {
  test('photo GPS, Word authors and PDF author', async ({ page }) => {
    const w = await start(page, 'file-privacy-check');
    await drop(page, fixture('image/gps.jpg'));
    await expect(page.getByRole('table').first()).toContainText('51.507333, -0.127667', { timeout: 20_000 });
    await expect(page.getByRole('link', { name: 'Remove photo metadata' })).toHaveAttribute('href', '/remove-exif');
    await drop(page, F('report.docx'));
    await expect(page.locator('#fpc-verdict')).toContainText('personal details');
    for (const t of ['Asha Rao', 'Li Wei', 'Acme Widgets Ltd', 'Sam Patel', '95 minutes']) await expect(page.locator('[data-tool-root]')).toContainText(t);
    await drop(page, F('notes.pdf'));
    await expect(page.locator('[data-tool-root] table').first()).toContainText('Asha Rao', { timeout: 20_000 });
    await expect(page.getByRole('link', { name: 'Edit or strip PDF metadata' })).toBeVisible();
    clean(w);
  });

  test('a damaged Office file shows a plain error', async ({ page }) => {
    const w = await start(page, 'file-privacy-check');
    await drop(page, F('corrupt.docx'));
    await expect(toolError(page)).toContainText('could not be opened');
    clean(w);
  });
});

for (const slug of ['text-encryption', 'file-encryption', 'password-strength', 'passphrase-generator', 'totp-generator', 'secret-scanner', 'file-privacy-check']) {
  test(`security: ${slug} passes axe`, async ({ page }) => {
    test.setTimeout(180_000);
    await openTool(page, slug);
    await expectNoA11yViolations(page);
  });
}
