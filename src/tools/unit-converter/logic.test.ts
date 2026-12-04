import { describe, it, expect } from 'vitest';
import { convert, formatNumber, parseNumber, belowAbsoluteZero, CATEGORIES } from './logic';

describe('unit conversion (exact SI and NIST factors)', () => {
  it('length', () => {
    expect(convert(1, 'length', 'mi', 'km')).toBe(1.609344);
    expect(convert(1, 'length', 'ft', 'in')).toBe(12);
    expect(formatNumber(convert(10, 'length', 'km', 'mi')!)).toBe('6.213711922');
    expect(convert(1, 'length', 'nmi', 'm')).toBe(1852);
  });
  it('area, volume, weight', () => {
    expect(convert(1, 'area', 'ac', 'm2')).toBe(4046.8564224);
    expect(convert(1, 'area', 'ha', 'ac')).toBe(2.47105381467165);
    expect(convert(1, 'volume', 'galus', 'L')).toBe(3.785411784);
    expect(convert(1, 'volume', 'galuk', 'galus')).toBeCloseTo(1.200949925504855, 13);
    expect(convert(1, 'weight', 'lb', 'kg')).toBe(0.45359237);
    expect(convert(1, 'weight', 'st', 'lb')).toBe(14);
    expect(convert(1, 'weight', 'kg', 'lb')).toBe(2.20462262184878);
  });
  it('temperature', () => {
    expect(convert(37, 'temperature', 'C', 'F')).toBe(98.6);
    expect(convert(-40, 'temperature', 'C', 'F')).toBe(-40);
    expect(convert(0, 'temperature', 'K', 'C')).toBe(-273.15);
    expect(convert(212, 'temperature', 'F', 'K')).toBe(373.15);
    expect(convert(491.67, 'temperature', 'R', 'C')).toBe(0);
    expect(belowAbsoluteZero(-300, 'C')).toBe(true);
    expect(belowAbsoluteZero(-459.67, 'F')).toBe(false);
  });
  it('data sizes in both bases', () => {
    expect(convert(1, 'data', 'GiB', 'B')).toBe(1073741824);
    expect(convert(1, 'data', 'GB', 'B')).toBe(1e9);
    expect(formatNumber(convert(500, 'data', 'GB', 'GiB')!)).toBe('465.6612873');
    expect(convert(1, 'data', 'Gbit', 'MB')).toBe(125);
    expect(convert(1, 'data', 'B', 'bit')).toBe(8);
  });
  it('speed, time, pressure, energy, cooking', () => {
    expect(formatNumber(convert(100, 'speed', 'kmh', 'mph')!)).toBe('62.13711922');
    expect(convert(1, 'speed', 'kn', 'kmh')).toBe(1.852);
    expect(convert(2.5, 'time', 'h', 'min')).toBe(150);
    expect(convert(1, 'time', 'yr', 'd')).toBe(365.25);
    expect(convert(1, 'pressure', 'psi', 'Pa')).toBe(6894.75729316836);
    expect(convert(1, 'pressure', 'atm', 'bar')).toBe(1.01325);
    expect(convert(760, 'pressure', 'torr', 'atm')).toBe(1);
    expect(convert(2000, 'energy', 'kcal', 'kJ')).toBe(8368);
    expect(convert(1, 'energy', 'kWh', 'MJ')).toBe(3.6);
    expect(convert(1, 'cooking', 'cupus', 'mL')).toBe(236.5882365);
    expect(convert(1, 'cooking', 'tbspus', 'tspus')).toBe(3);
    expect(convert(1, 'cooking', 'cupus', 'flozus')).toBe(8);
  });
  it('unknown units and categories', () => {
    expect(convert(1, 'length', 'm', 'kg')).toBe(null);
    expect(convert(1, 'nope', 'm', 'km')).toBe(null);
  });
  it('every category has its defaults and unique unit ids', () => {
    for (const c of CATEGORIES) {
      const ids = c.units.map((u) => u.id);
      expect(new Set(ids).size, c.id).toBe(ids.length);
      expect(ids.includes(c.defaults[0]) && ids.includes(c.defaults[1]), c.id).toBe(true);
    }
  });
});

describe('formatting and parsing', () => {
  it('formats', () => {
    expect(formatNumber(1234567.891)).toBe('1,234,567.891');
    expect(formatNumber(0.000123)).toBe('0.000123');
    expect(formatNumber(1.602176634e-19)).toBe('1.602176634 × 10^-19');
    expect(formatNumber(2.5e20)).toBe('2.5 × 10^20');
    expect(formatNumber(-40)).toBe('-40');
    expect(formatNumber(0)).toBe('0');
  });
  it('parses', () => {
    expect(parseNumber('1,234.5')).toBe(1234.5);
    expect(parseNumber('1e3')).toBe(1000);
    expect(parseNumber('-40')).toBe(-40);
    expect(parseNumber('.5')).toBe(0.5);
    expect(parseNumber('12abc')).toBe(null);
    expect(parseNumber('')).toBe(null);
  });
});
