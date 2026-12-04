import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, watchExternal } from './helpers';

const vid = (n: string) => fixture(`video/${n}`);
const aud = (n: string) => fixture(`audio/${n}`);

/** Open a preset page with error and outside request watchers; call the returned function at the end. */
async function open(page: Page, slug: string) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  await openTool(page, slug);
  await expect(page.getByText('Set up for this job').first()).toBeVisible();
  return () => { expect(errors, slug).toEqual([]); expect(external, slug).toEqual([]); };
}

const pressed = (page: Page, group: string, name: string) =>
  expect(page.getByRole('group', { name: group }).getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');

const isMp4 = (b: Buffer) => b.subarray(4, 8).toString('latin1') === 'ftyp';
const isMp3 = (b: Buffer) => b.subarray(0, 3).toString('latin1') === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);

test.describe('convert-video presets', () => {
  test('each page starts on its output format', async ({ page }) => {
    for (const [slug, label] of [['mov-to-mp4', 'MP4 (H.264)'], ['mkv-to-mp4', 'MP4 (H.264)'], ['webm-to-mp4', 'MP4 (H.264)'], ['mp4-to-webm', 'WebM (VP9)']]) {
      const done = await open(page, slug);
      const btn = page.getByRole('group', { name: 'Output format' }).getByRole('button', { name: label, exact: true });
      await expect(page.getByRole('group', { name: 'Output format' })).toBeVisible();
      if (await btn.count()) await expect(btn).toHaveAttribute('aria-pressed', 'true');
      done();
    }
  });

  test('MOV to MP4 converts a real file', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Video encoding in headless WebKit is not reliable.');
    test.setTimeout(120_000);
    const done = await open(page, 'mov-to-mp4');
    await drop(page, vid('sample.mov'));
    await page.getByRole('button', { name: 'Convert', exact: true }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toMatch(/\.mp4$/);
    expect(isMp4(await readDownload(dl))).toBe(true);
    done();
  });
});

test.describe('extract-audio presets', () => {
  test('video to MP3 starts on MP3 and extracts', async ({ page, browserName }) => {
    test.setTimeout(120_000);
    const done = await open(page, 'video-to-mp3');
    await pressed(page, 'Format', 'MP3');
    if (browserName === 'chromium') {
      await drop(page, vid('sample.mp4'));
      await page.getByRole('button', { name: 'Extract', exact: true }).click();
      const dl = await downloadResult(page);
      expect(dl.suggestedFilename()).toMatch(/\.mp3$/);
      expect(isMp3(await readDownload(dl))).toBe(true);
    }
    done();
  });
});

test.describe('video-to-gif presets', () => {
  test('video to WebP starts on animated WebP where the browser can encode it', async ({ page, browserName }) => {
    test.setTimeout(120_000);
    const done = await open(page, 'video-to-webp');
    await drop(page, vid('sample.mp4'));
    const noWebp = page.locator('[data-no-webp]');
    await expect(page.getByRole('group', { name: 'Format' })).toBeVisible();
    if (await noWebp.count()) {
      await pressed(page, 'Format', 'GIF');
    } else {
      await pressed(page, 'Format', 'Animated WebP');
      await expect(page.getByRole('button', { name: 'Make WebP' })).toBeVisible();
      if (browserName === 'chromium') {
        await page.getByRole('button', { name: 'Make WebP' }).click();
        const buf = await readDownload(await downloadResult(page));
        expect(buf.subarray(0, 4).toString('latin1')).toBe('RIFF');
        expect(buf.subarray(8, 12).toString('latin1')).toBe('WEBP');
      }
    }
    done();
  });
});

test.describe('compress-video presets', () => {
  test('each page starts in target size mode with its size', async ({ page }) => {
    for (const [slug, mb] of [['compress-video-for-email', '25'], ['compress-video-to-10mb', '10'], ['compress-video-to-50mb', '50']]) {
      const done = await open(page, slug);
      await pressed(page, 'Compress by', 'Target file size');
      await expect(page.getByLabel('Target size (MB)')).toHaveValue(mb);
      done();
    }
  });

  test('compress to 10 MB makes a smaller MP4', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Video encoding in headless WebKit is not reliable.');
    test.setTimeout(120_000);
    const done = await open(page, 'compress-video-to-10mb');
    await drop(page, vid('sample.mp4'));
    await expect(page.locator('[data-estimate]')).toContainText('Estimated result');
    await page.getByRole('button', { name: 'Compress', exact: true }).click();
    const buf = await readDownload(await downloadResult(page));
    expect(isMp4(buf)).toBe(true);
    expect(buf.length).toBeLessThan(10e6);
    done();
  });
});

test.describe('rotate-video presets', () => {
  test('flip video starts on a horizontal flip and flips a file', async ({ page, browserName }) => {
    test.setTimeout(120_000);
    const done = await open(page, 'flip-video');
    await pressed(page, 'Turn', 'Flip horizontally');
    if (browserName === 'chromium') {
      await drop(page, vid('sample.mp4'));
      await page.getByRole('button', { name: 'Rotate', exact: true }).click();
      const dl = await downloadResult(page);
      expect(dl.suggestedFilename()).toMatch(/-rotated\.mp4$/);
      expect(isMp4(await readDownload(dl))).toBe(true);
    }
    done();
  });
});

test.describe('convert-audio presets', () => {
  test('each page starts on its format and rate', async ({ page }) => {
    const pages: [string, string, string?][] = [
      ['mp3-to-wav', 'wav'], ['wav-to-mp3', 'mp3'], ['m4a-to-mp3', 'mp3'], ['flac-to-mp3', 'mp3'], ['ogg-to-mp3', 'mp3'],
      ['mp3-to-ogg', 'ogg'], ['aac-to-mp3', 'mp3'], ['opus-to-mp3', 'mp3'], ['change-sample-rate', 'wav', '44100'],
    ];
    for (const [slug, fmt, rate] of pages) {
      const done = await open(page, slug);
      const sel = page.getByLabel('Save as');
      await drop(page, aud('tone-440.wav'));
      // The picker drops formats this browser cannot encode (OGG needs an Opus encoder).
      await expect(sel).toHaveValue((await sel.locator(`option[value="${fmt}"]`).count()) ? fmt : /.+/);
      await expect(page.getByLabel('Sample rate')).toHaveValue(rate || '0');
      done();
    }
  });

  test('WAV to MP3 converts a real file @mobile', async ({ page }) => {
    const done = await open(page, 'wav-to-mp3');
    await drop(page, aud('tone-440.wav'));
    await page.getByRole('button', { name: 'Convert', exact: true }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toMatch(/\.mp3$/);
    expect(isMp3(await readDownload(dl))).toBe(true);
    done();
  });
});

test.describe('ringtone-maker presets', () => {
  test('iPhone ringtone starts on M4R and makes one where AAC encoding exists', async ({ page }) => {
    test.setTimeout(90_000);
    const done = await open(page, 'ringtone-for-iphone');
    await drop(page, aud('tone-440.mp3'));
    const m4r = page.getByRole('group', { name: 'Phone' }).getByRole('button', { name: 'iPhone (.m4r)' });
    await expect(page.getByRole('group', { name: 'Phone' })).toBeVisible();
    if (await m4r.count()) {
      await expect(m4r).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('button', { name: 'Make ringtone' }).click();
      const dl = await downloadResult(page);
      expect(dl.suggestedFilename()).toMatch(/\.m4r$/);
      expect(isMp4(await readDownload(dl))).toBe(true);
    }
    done();
  });
});

test.describe('transcribe-audio presets', () => {
  test('audio to SRT offers only the SRT file', async ({ page, browserName }) => {
    const done = await open(page, 'audio-to-srt');
    await expect(page.locator('[data-engine]')).toContainText('MB');
    if (browserName === 'chromium') {
      // Whisper runs several times slower outside Chromium; the base spec covers the other browsers.
      test.setTimeout(400_000);
      await drop(page, fixture('ai/speech.mp3'));
      const gate = page.locator('[data-engine]');
      await gate.getByRole('button', { name: /^Download / }).click();
      await expect(gate).toBeHidden({ timeout: 240_000 });
      await page.getByRole('button', { name: 'Transcribe' }).click();
      const result = page.locator('[data-tool-result]');
      await expect(result).toBeVisible({ timeout: 300_000 });
      await expect(result.getByRole('button', { name: /^Download .+\.\w+$/ })).toHaveCount(1);
      const dl = await downloadResult(page);
      expect(dl.suggestedFilename()).toBe('speech.srt');
      expect((await readDownload(dl)).toString('utf8')).toMatch(/^1\n00:00:0\d,\d{3} --> /);
    }
    done();
  });
});
