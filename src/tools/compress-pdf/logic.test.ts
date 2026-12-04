// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as mupdf from 'mupdf';
import { targetDims, maxImagePx, downscale, parseTargetMB, lightestFit, outcome, LADDER, PRESETS } from './logic';
import { compressPass } from './core';

const fx = (n: string) => new Uint8Array(readFileSync(`tests/fixtures/pdf2/${n}`));

describe('compress-pdf logic', () => {
  it('caps image size by page size and dpi', () => {
    expect(maxImagePx(792, 150)).toBe(1650);
    expect(maxImagePx(792, 72)).toBe(792);
    expect(targetDims(1600, 1200, 800)).toEqual([800, 600]);
    expect(targetDims(500, 400, 800)).toEqual([500, 400]);
    expect(targetDims(3, 3000, 100)).toEqual([1, 100]);
  });

  it('downscales by averaging areas', () => {
    // 4x2 grey image to 2x1: each output pixel averages a 2x2 block.
    const src = [0, 100, 200, 255, 50, 150, 100, 255];
    expect([...downscale(src, 4, 2, 1, 4, 2, 1)]).toEqual([75, 203]);
    // RGB with padded stride (stride 8 for 2 pixels of 3 bytes).
    const rgb = [10, 20, 30, 30, 40, 50, 0, 0];
    expect([...downscale(rgb, 2, 1, 3, 8, 1, 1)]).toEqual([20, 30, 40]);
  });

  it('parses target sizes', () => {
    expect(parseTargetMB('1.5')).toBe(1_500_000);
    expect(parseTargetMB('0,5')).toBe(500_000);
    expect(parseTargetMB('0')).toBeNull();
    expect(parseTargetMB('big')).toBeNull();
  });

  it('finds the lightest fitting step', async () => {
    const sizes = [900, 700, 500, 300, 200];
    expect(await lightestFit(sizes.length, async (i) => sizes[i] <= 550)).toBe(2);
    expect(await lightestFit(sizes.length, async (i) => sizes[i] <= 1000)).toBe(0);
    expect(await lightestFit(sizes.length, async (i) => sizes[i] <= 100)).toBe(-1);
  });

  it('describes the outcome', () => {
    const f = (n: number) => `${n} B`;
    expect(outcome('a.pdf', 1000, 400, f)).toBe('a.pdf: 1000 B to 400 B (60% smaller).');
    expect(outcome('a.pdf', 1000, 1200, f)).toMatch(/already compact/);
    expect(outcome('a.pdf', 1000, null, f)).toMatch(/nothing new to download/);
  });

  it('ladder goes from light to strong', () => {
    for (let i = 1; i < LADDER.length; i++) expect(LADDER[i].quality).toBeLessThan(LADDER[i - 1].quality);
    expect(PRESETS.strong.quality).toBeLessThan(PRESETS.balanced.quality);
  });
});

describe('compress-pdf with MuPDF', () => {
  it('shrinks a PDF with photos and keeps its pages and text', () => {
    const src = fx('photos.pdf');
    const r = compressPass(mupdf, src, 'photos.pdf', PRESETS.balanced);
    expect(r.images).toBe(2);
    expect(r.rewritten).toBeGreaterThanOrEqual(1);
    expect(r.bytes.length).toBeLessThan(src.length * 0.7);
    const out = new mupdf.PDFDocument(r.bytes);
    expect(out.countPages()).toBe(2);
    expect(out.loadPage(0).toStructuredText('').asText()).toContain('Photo page one');
    // The images still decode.
    const pix = out.loadPage(0).toPixmap(mupdf.Matrix.scale(0.5, 0.5), mupdf.ColorSpace.DeviceRGB, false);
    expect(pix.getWidth()).toBe(306);
  });

  it('stronger settings give smaller files', () => {
    const src = fx('photos.pdf');
    const light = compressPass(mupdf, src, 'photos.pdf', PRESETS.light).bytes.length;
    const strong = compressPass(mupdf, src, 'photos.pdf', PRESETS.strong).bytes.length;
    expect(strong).toBeLessThan(light);
  });

  it('refuses corrupt and locked files with plain messages', () => {
    expect(() => compressPass(mupdf, fx('corrupt.pdf'), 'corrupt.pdf', PRESETS.light)).toThrow('could not be read as a PDF');
    expect(() => compressPass(mupdf, fx('locked.pdf'), 'locked.pdf', PRESETS.light)).toThrow('password protected');
  });
});
