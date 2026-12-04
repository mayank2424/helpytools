import { describe, it, expect } from 'vitest';
import { plannedSize, fitFor, fitSummary, allSameSize, largest } from './logic';

const s = (w: number, h: number) => ({ w, h });

describe('merge sizes', () => {
  it('plans the output frame', () => {
    expect(largest([s(320, 180), s(640, 360)])).toEqual(s(640, 360));
    expect(plannedSize([s(320, 180), s(640, 360)], 'largest')).toEqual(s(640, 360));
    expect(plannedSize([s(320, 180), s(640, 360)], 'first')).toEqual(s(320, 180));
    expect(plannedSize([s(320, 180), s(640, 360)], '720')).toEqual(s(1280, 720));
    expect(plannedSize([s(1080, 1920)], '1080')).toEqual(s(1080, 1920));
    expect(plannedSize([s(641, 361)], 'first')).toEqual(s(642, 362));
  });
  it('says how clips fit', () => {
    expect(fitFor(s(640, 360), s(640, 360))).toBe('as is');
    expect(fitFor(s(320, 180), s(640, 360))).toBe('scaled');
    expect(fitFor(s(1080, 1920), s(1920, 1080))).toBe('bars left and right');
    expect(fitFor(s(1920, 800), s(1920, 1080))).toBe('bars top and bottom');
    expect(allSameSize([s(1, 2), s(1, 2)])).toBe(true);
    expect(fitSummary([s(640, 360)], s(640, 360))).toBe('');
    expect(fitSummary([s(320, 180), s(640, 360)], s(640, 360))).toBe('Clips are fitted into 640x360: each is scaled to fit whole, keeping its shape. Nothing is cropped or stretched.');
    expect(fitSummary([s(1080, 1920), s(1920, 1080)], s(1920, 1080))).toMatch(/with bars where the shape differs/);
  });
});
