import { describe, it, expect } from 'vitest';
import {
  freshState, orientedSize, coverScale, rotateState, flipState, cropOf, outputSize, fitLong, resizeForCrop, textBox,
  compose, buildMatrix, applyMatrix, isIdentity, IDENTITY, sharpen, pixelate, boxBlur, redactPixels, redactBlock,
  historyOf, record, undo, redo, describeEdits, arrowHead, simplify, itemBounds, offsetM, scaleM, NO_ADJUST,
  type EditState, type TextItem,
} from './logic';

const full = { w: 400, h: 300 };
const text = (x: number, y: number): TextItem => ({ kind: 'text', id: 't', x, y, text: 'Hi', size: 20, color: '#FFFFFF', font: 'sans', bold: false, opacity: 1, style: 'plain' });

describe('geometry', () => {
  it('swaps sides for odd quarter turns', () => {
    expect(orientedSize(full, 1)).toEqual({ w: 300, h: 400 });
    expect(orientedSize(full, 2)).toEqual({ w: 400, h: 300 });
    expect(orientedSize(full, -1)).toEqual({ w: 300, h: 400 });
  });
  it('cover scale is 1 when level and grows with the angle', () => {
    expect(coverScale(400, 300, 0)).toBe(1);
    const c = Math.cos(Math.PI / 18), s = Math.sin(Math.PI / 18);
    expect(coverScale(400, 300, 10)).toBeCloseTo(Math.max((400 * c + 300 * s) / 400, (400 * s + 300 * c) / 300), 10);
    expect(coverScale(400, 300, -10)).toBeCloseTo(coverScale(400, 300, 10), 10);
  });
  it('rotating right moves the crop and overlays with the picture', () => {
    const s: EditState = { ...freshState(), crop: { x: 0, y: 0, w: 100, h: 50 }, items: [text(10, 20)] };
    const r = rotateState(s, full, 1);
    expect(r.quarter).toBe(1);
    expect(r.crop).toEqual({ x: 250, y: 0, w: 50, h: 100 });
    expect((r.items[0] as TextItem).x).toBe(280);
    expect((r.items[0] as TextItem).y).toBe(10);
    const back = rotateState(r, full, -1);
    expect(back.quarter).toBe(0);
    expect(back.crop).toEqual(s.crop);
    expect((back.items[0] as TextItem).x).toBe(10);
  });
  it('a turn swaps the flips, and four turns come back', () => {
    let s = { ...freshState(), flipH: true };
    s = rotateState(s, full, 1);
    expect([s.flipH, s.flipV]).toEqual([false, true]);
    for (let i = 0; i < 3; i++) s = rotateState(s, full, 1);
    expect([s.quarter, s.flipH, s.flipV]).toEqual([0, true, false]);
  });
  it('rotation swaps a set resize', () => {
    expect(rotateState({ ...freshState(), resize: { w: 200, h: 100 } }, full, 1).resize).toEqual({ w: 100, h: 200 });
  });
  it('flipping mirrors overlays and negates straighten', () => {
    const s = { ...freshState(), straighten: 5, crop: { x: 10, y: 20, w: 100, h: 50 }, items: [text(10, 20)] };
    const f = flipState(s, full, 'h');
    expect(f.flipH).toBe(true);
    expect(f.straighten).toBe(-5);
    expect(f.crop).toEqual({ x: 290, y: 20, w: 100, h: 50 });
    expect((f.items[0] as TextItem).x).toBe(390);
    const v = flipState(s, full, 'v');
    expect(v.crop).toEqual({ x: 10, y: 230, w: 100, h: 50 });
  });
  it('crop is clamped into the image and output defaults to the crop', () => {
    const s = { ...freshState(), crop: { x: 350, y: -10, w: 200, h: 100 } };
    expect(cropOf(s, full)).toEqual({ x: 350, y: 0, w: 50, h: 100 });
    expect(outputSize(s, full)).toEqual({ w: 50, h: 100 });
    expect(outputSize({ ...s, resize: { w: 25.4, h: 50 } }, full)).toEqual({ w: 25, h: 50 });
    expect(outputSize(freshState(), full)).toEqual({ w: 400, h: 300 });
  });
  it('fits a long side without enlarging', () => {
    expect(fitLong(4000, 3000, 1400)).toEqual({ w: 1400, h: 1050 });
    expect(fitLong(300, 200, 1400)).toEqual({ w: 300, h: 200 });
  });
  it('keeps a locked resize ratio when the crop changes', () => {
    expect(resizeForCrop({ w: 200, h: 150 }, { x: 0, y: 0, w: 100, h: 100 }, true)).toEqual({ w: 200, h: 200 });
    expect(resizeForCrop({ w: 200, h: 150 }, { x: 0, y: 0, w: 100, h: 100 }, false)).toEqual({ w: 200, h: 150 });
    expect(resizeForCrop(null, { x: 0, y: 0, w: 1, h: 1 }, true)).toBeNull();
  });
  it('text box surrounds the measured lines', () => {
    expect(textBox({ x: 100, y: 100, size: 20 }, [60])).toEqual({ x: 64, y: 82, w: 72, h: 36 });
  });
  it('arrow heads sit behind the tip, mirrored around the line', () => {
    const [l, r] = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 4);
    expect(l.x).toBeCloseTo(100 - 18 * Math.cos((28 * Math.PI) / 180), 6);
    expect(l.y).toBeCloseTo(18 * Math.sin((28 * Math.PI) / 180), 6);
    expect(r.y).toBeCloseTo(-l.y, 6);
  });
  it('simplify drops close points but keeps the ends', () => {
    const pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 10, y: 0 }, { x: 11, y: 0 }];
    expect(simplify(pts, 5)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 11, y: 0 }]);
  });
  it('mark bounds include half the line width', () => {
    expect(itemBounds({ kind: 'rect', id: 'r', a: { x: 10, y: 10 }, b: { x: 30, y: 40 }, color: '#000000', width: 4 })).toEqual({ x: 8, y: 8, w: 24, h: 34 });
  });
});

describe('colour', () => {
  it('neutral settings give the identity', () => {
    expect(isIdentity(buildMatrix(NO_ADJUST, 'none'))).toBe(true);
    expect(isIdentity(buildMatrix(NO_ADJUST, 'mono', 0))).toBe(true);
  });
  it('composes in order', () => {
    expect(compose(scaleM(2), offsetM(10))).toEqual([2, 0, 0, 10, 0, 2, 0, 10, 0, 0, 2, 10]);
    expect(compose(offsetM(10), scaleM(2))).toEqual([2, 0, 0, 20, 0, 2, 0, 20, 0, 0, 2, 20]);
    expect(compose(IDENTITY, scaleM(3))).toEqual(scaleM(3));
  });
  it('grayscale makes channels equal', () => {
    const d = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 128]);
    applyMatrix(d, buildMatrix(NO_ADJUST, 'mono'));
    expect([d[0], d[1], d[2], d[3]]).toEqual([54, 54, 54, 255]);
    expect([d[4], d[5], d[6], d[7]]).toEqual([18, 18, 18, 128]);
  });
  it('sepia turns white warm', () => {
    const d = new Uint8ClampedArray([255, 255, 255, 255]);
    applyMatrix(d, buildMatrix(NO_ADJUST, 'sepia'));
    expect([d[0], d[1], d[2]]).toEqual([255, 255, 239]);
  });
  it('invert gives the negative, keeps alpha, and half strength meets in the middle', () => {
    const d = new Uint8ClampedArray([255, 0, 100, 77, 0, 0, 0, 255]);
    applyMatrix(d, buildMatrix(NO_ADJUST, 'invert'));
    expect(Array.from(d)).toEqual([0, 255, 155, 77, 255, 255, 255, 255]);
    const half = new Uint8ClampedArray([0, 255, 100, 255]);
    applyMatrix(half, buildMatrix(NO_ADJUST, 'invert', 50));
    expect([half[0], half[1], half[2]]).toEqual([128, 128, 128]);
  });
  it('brightness, exposure and contrast move values as expected', () => {
    const at = (adj: Partial<typeof NO_ADJUST>, v: number) => { const d = new Uint8ClampedArray([v, v, v, 255]); applyMatrix(d, buildMatrix({ ...NO_ADJUST, ...adj }, 'none')); return d[0]; };
    expect(at({ brightness: 50 }, 100)).toBe(140);
    expect(at({ exposure: 100 }, 100)).toBe(200);
    expect(at({ contrast: 100 }, 100)).toBe(72);
    expect(at({ contrast: 100 }, 200)).toBe(255);
    expect(at({ contrast: -100 }, 30)).toBe(128);
  });
  it('saturation -100 equals grayscale, warmth raises red and lowers blue', () => {
    const d = new Uint8ClampedArray([200, 100, 50, 255]);
    applyMatrix(d, buildMatrix({ ...NO_ADJUST, saturation: -100 }, 'none'));
    expect(d[0]).toBe(d[1]); expect(d[1]).toBe(d[2]);
    const w = new Uint8ClampedArray([100, 100, 100, 255]);
    applyMatrix(w, buildMatrix({ ...NO_ADJUST, warmth: 100 }, 'none'));
    expect([w[0], w[1], w[2]]).toEqual([120, 102, 80]);
  });
  it('sharpen leaves flat areas alone and lifts a bright dot', () => {
    const w = 3, hh = 3;
    const d = new Uint8ClampedArray(w * hh * 4).fill(100);
    expect(Array.from(sharpen(d, w, hh, 100))).toEqual(Array.from(d));
    d[4 * 4] = 140;
    const out = sharpen(d, w, hh, 100);
    expect(out[4 * 4]).toBe(236);
  });
});

describe('hiding regions', () => {
  it('pixelate averages each block', () => {
    const d = new Uint8ClampedArray([0, 0, 0, 255, 100, 100, 100, 255, 200, 0, 0, 255, 200, 0, 0, 255]);
    pixelate(d, 2, 2, 2);
    expect(Array.from(d.slice(0, 4))).toEqual([125, 25, 25, 255]);
    expect(Array.from(d.slice(12, 16))).toEqual([125, 25, 25, 255]);
  });
  it('box blur keeps a flat colour and spreads an edge', () => {
    const flat = new Uint8ClampedArray(5 * 1 * 4).fill(80);
    boxBlur(flat, 5, 1, 2);
    expect(Array.from(flat)).toEqual(Array(20).fill(80));
    const edge = new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255]);
    boxBlur(edge, 4, 1, 1);
    expect(edge[4]).toBe(85); expect(edge[8]).toBe(170);
  });
  it('no pixel of a detailed region survives redaction', () => {
    const w = 16, hh = 16;
    const d = new Uint8ClampedArray(w * hh * 4);
    for (let i = 0; i < w * hh; i++) { d[i * 4] = (i * 37) % 256; d[i * 4 + 1] = (i * 91) % 256; d[i * 4 + 2] = (i * 13) % 256; d[i * 4 + 3] = 255; }
    const before = d.slice();
    redactPixels(d, w, hh, 'blur', 8);
    let same = 0;
    for (let i = 0; i < w * hh; i++) if (d[i * 4] === before[i * 4] && d[i * 4 + 1] === before[i * 4 + 1] && d[i * 4 + 2] === before[i * 4 + 2]) same++;
    expect(same).toBe(0);
  });
  it('block size grows with strength and image size', () => {
    expect(redactBlock(1, 400)).toBe(4);
    expect(redactBlock(100, 1000)).toBe(52);
    expect(redactBlock(50, 4000)).toBe(102);
  });
});

describe('history', () => {
  it('records, undoes and redoes', () => {
    const a = freshState();
    let hh = historyOf(a);
    hh = record(hh, { ...a, quarter: 1 });
    hh = record(hh, { ...a, quarter: 2 });
    expect(hh.past.length).toBe(2);
    hh = undo(hh);
    expect(hh.present.quarter).toBe(1);
    hh = redo(hh);
    expect(hh.present.quarter).toBe(2);
    hh = undo(undo(hh));
    expect(hh.present.quarter).toBe(0);
    expect(undo(hh)).toBe(hh);
    hh = record(hh, { ...a, flipH: true });
    expect(hh.future).toEqual([]);
  });
  it('ignores a state equal to the present and caps its length', () => {
    let hh = historyOf(freshState());
    expect(record(hh, freshState())).toBe(hh);
    for (let i = 1; i <= 10; i++) hh = record(hh, { ...freshState(), straighten: i }, 4);
    expect(hh.past.length).toBe(4);
    expect(hh.past[0].straighten).toBe(6);
  });
});

describe('statement words', () => {
  it('lists each kind of edit', () => {
    const s: EditState = { ...freshState(), quarter: 1, flipH: true, crop: { x: 0, y: 0, w: 120, h: 80 }, filter: 'sepia', filterAmount: 60,
      adjust: { ...NO_ADJUST, brightness: 10, contrast: -5 }, resize: { w: 60, h: 40 },
      items: [text(1, 1), { kind: 'redact', id: 'r', rect: { x: 0, y: 0, w: 5, h: 5 }, mode: 'blur', strength: 50 }, { kind: 'arrow', id: 'a', a: { x: 0, y: 0 }, b: { x: 5, y: 5 }, color: '#000000', width: 2 }] };
    expect(describeEdits(s, full)).toEqual([
      { label: 'Orientation', value: 'turned 90°, flipped left to right' },
      { label: 'Crop', value: '120 × 80' },
      { label: 'Filter', value: 'Sepia at 60%' },
      { label: 'Adjustments', value: 'brightness +10, contrast -5' },
      { label: 'Text', value: '1 text' },
      { label: 'Drawing', value: '1 mark' },
      { label: 'Hidden regions', value: '1' },
      { label: 'Resize', value: '60 × 40' },
    ]);
    expect(describeEdits(freshState(), full)).toEqual([]);
  });
});
