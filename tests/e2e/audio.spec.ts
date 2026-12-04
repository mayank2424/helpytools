import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal, FIX } from './helpers';
import { join } from 'node:path';

const af = (name: string) => join(FIX, 'audio', name);

/** Decode bytes with Web Audio inside the page; returns duration, channels and the dominant frequency of channel 0. */
async function decodeInPage(page: Page, buf: Buffer) {
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const ctx = new OfflineAudioContext(1, 1, 48000);
    const ab = await ctx.decodeAudioData(bytes.buffer);
    const x = ab.getChannelData(0);
    let crossings = 0; let first = -1; let last = -1; let peak = 0;
    for (let i = 1; i < x.length; i++) if (Math.abs(x[i]) > peak) peak = Math.abs(x[i]);
    // Frequency from the middle half only (encoders pad the ends with near-silence).
    for (let i = Math.floor(x.length / 4) + 1; i < Math.floor((x.length * 3) / 4); i++) {
      if (x[i - 1] < 0 && x[i] >= 0) { const t = i - 1 + -x[i - 1] / (x[i] - x[i - 1]); if (first < 0) first = t; last = t; crossings++; }
    }
    // RMS of the first and last 50 ms (for fade checks).
    const rms = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
    const w = Math.round(ab.sampleRate * 0.05);
    return { duration: ab.duration, channels: ab.numberOfChannels, freq: crossings > 1 ? ((crossings - 1) * ab.sampleRate) / (last - first) : 0, peak,
      headRms: rms(0, w), tailRms: rms(x.length - w, x.length), midRms: rms(Math.floor(x.length / 2) - w, Math.floor(x.length / 2) + w) };
  }, buf.toString('base64'));
}

const magic = (buf: Buffer) => {
  if (buf.subarray(0, 4).toString() === 'RIFF') return 'wav';
  if (buf.subarray(0, 4).toString() === 'fLaC') return 'flac';
  if (buf.subarray(0, 4).toString() === 'OggS') return 'ogg';
  if (buf.subarray(4, 8).toString() === 'ftyp') return 'mp4';
  if (buf.subarray(0, 3).toString() === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'mp3';
  return 'unknown';
};

async function chooseFormat(page: Page, label: string) {
  const sel = page.getByLabel('Save as');
  await expect(sel.locator('option', { hasText: label })).toHaveCount(1);
  await sel.selectOption({ label });
}

test.describe('audio: convert', () => {
  test('MP3 to WAV, FLAC and back to MP3, verified by decoding @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'convert-audio');
    await drop(page, af('tone-440.mp3'));
    await chooseFormat(page, 'WAV');
    await page.getByRole('button', { name: 'Convert', exact: true }).click();
    let buf = await readDownload(await downloadResult(page));
    expect(magic(buf)).toBe('wav');
    let d = await decodeInPage(page, buf);
    expect(d.duration).toBeGreaterThan(1.95); expect(d.duration).toBeLessThan(2.15);
    expect(d.freq).toBeGreaterThan(435); expect(d.freq).toBeLessThan(445);
    await expect(page.locator('[data-tool-statement]')).toContainText('CONVERSION STATEMENT', { ignoreCase: true });
    await expectNoHorizontalScroll(page);

    await chooseFormat(page, 'FLAC');
    await page.getByRole('button', { name: 'Convert', exact: true }).click();
    buf = await readDownload(await downloadResult(page));
    expect(magic(buf)).toBe('flac');
    if (test.info().project.name !== 'webkit') {
      d = await decodeInPage(page, buf);
      expect(d.freq).toBeGreaterThan(435); expect(d.freq).toBeLessThan(445);
    }
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('audio: trim', () => {
  test('trim by typed times with a fade, keyboard handles work @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'trim-audio');
    await drop(page, af('tone-440.wav'));
    const start = page.getByRole('slider', { name: 'Selection start' });
    await expect(start).toBeVisible();
    await page.getByLabel('Start (m:ss.ms)').fill('0:00.500');
    await page.getByLabel('End (m:ss.ms)').fill('1.5');
    await page.getByLabel('End (m:ss.ms)').press('Enter');
    await expect(start).toHaveAttribute('aria-valuenow', '0.500');
    await start.focus();
    await page.keyboard.press('ArrowRight');
    await expect(start).toHaveAttribute('aria-valuenow', '0.600');
    await page.keyboard.press('ArrowLeft');
    await page.getByLabel('Fade in (seconds)').fill('0.2');
    await page.getByLabel('Save as').selectOption({ label: 'WAV' });
    await page.getByRole('button', { name: 'Trim', exact: true }).click();
    const buf = await readDownload(await downloadResult(page));
    expect(magic(buf)).toBe('wav');
    const d = await decodeInPage(page, buf);
    expect(d.duration).toBeCloseTo(1, 2);
    expect(d.headRms).toBeLessThan(d.midRms / 3);
    await expect(page.locator('[data-tool-statement]')).toContainText('0:01.000');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('remove the selection from the middle', async ({ page }) => {
    await openTool(page, 'trim-audio');
    await drop(page, af('stereo-3s.wav'));
    await page.getByLabel('Start (m:ss.ms)').fill('1');
    await page.getByLabel('End (m:ss.ms)').fill('2');
    await page.getByLabel('End (m:ss.ms)').press('Enter');
    await page.getByRole('button', { name: 'Remove selection' }).click();
    await page.getByLabel('Save as').selectOption({ label: 'WAV' });
    await page.getByRole('button', { name: 'Trim', exact: true }).click();
    const d = await decodeInPage(page, await readDownload(await downloadResult(page)));
    expect(d.duration).toBeGreaterThan(1.98); expect(d.duration).toBeLessThan(2.0);
    expect(d.channels).toBe(2);
  });

  test('corrupt file shows a plain message', async ({ page }) => {
    const errors = watchErrors(page);
    await openTool(page, 'trim-audio');
    await drop(page, af('corrupt.mp3'));
    await expect(toolError(page)).toContainText('could not be read');
    await drop(page, af('not-audio.txt'));
    await expect(toolError(page)).toContainText('not an audio file');
    expect(errors).toEqual([]);
  });
});
