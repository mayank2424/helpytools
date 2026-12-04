import { describe, it, expect } from 'vitest';
import { toDms, exposure, summaryRows, gpsOf } from './logic';

describe('exif formatting', () => {
  it('converts decimal degrees to DMS', () => {
    expect(toDms(51.507333333, true)).toBe('51° 30′ 26.4″ N');
    expect(toDms(-0.127666667, false)).toBe('0° 7′ 39.6″ W');
    expect(toDms(-33.9999999, true)).toBe('34° 0′ 0.0″ S');
  });
  it('formats exposure', () => {
    expect(exposure(0.004)).toBe('1/250 s');
    expect(exposure(2)).toBe('2 s');
    expect(exposure(0)).toBe('');
  });
  it('summarises camera facts', () => {
    const rows = summaryRows({ Make: 'fnrow', Model: 'Test camera 1', FNumber: 2.8, ExposureTime: 0.004, ISO: 200, FocalLength: 50, ExifImageWidth: 640, ExifImageHeight: 480 });
    expect(rows).toEqual([
      { label: 'Camera', value: 'fnrow Test camera 1' },
      { label: 'Settings', value: 'f/2.8 · 1/250 s · ISO 200 · 50 mm' },
      { label: 'Pixels', value: '640 × 480' },
    ]);
  });
  it('reads GPS with altitude below sea level', () => {
    expect(gpsOf({ latitude: 1, longitude: 2, GPSAltitude: 5, GPSAltitudeRef: 1 })).toEqual({ lat: 1, lon: 2, alt: -5 });
    expect(gpsOf({})).toBeNull();
  });
});
