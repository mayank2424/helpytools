/**
 * Unit definitions with exact factors to one base unit per category. Factors come from SI and NIST
 * definitions (NIST SP 811 and Handbook 44): for example 1 inch = 0.0254 m and 1 pound = 0.45359237 kg exactly.
 */

export interface Unit { id: string; label: string; factor: number; note?: string }
export interface Category { id: string; label: string; base: string; units: Unit[]; defaults: [string, string]; example: number }

const US_GAL = 3.785411784; // litres, exact (231 cubic inches)
const IMP_GAL = 4.54609; // litres, exact
const LB = 0.45359237; // kg, exact
const G0 = 9.80665; // m/s2, standard gravity, exact

export const CATEGORIES: Category[] = [
  { id: 'length', label: 'Length', base: 'm', defaults: ['km', 'mi'], example: 10, units: [
    { id: 'nm', label: 'Nanometres (nm)', factor: 1e-9 }, { id: 'um', label: 'Micrometres (µm)', factor: 1e-6 },
    { id: 'mm', label: 'Millimetres (mm)', factor: 0.001 }, { id: 'cm', label: 'Centimetres (cm)', factor: 0.01 },
    { id: 'm', label: 'Metres (m)', factor: 1 }, { id: 'km', label: 'Kilometres (km)', factor: 1000 },
    { id: 'in', label: 'Inches (in)', factor: 0.0254 }, { id: 'ft', label: 'Feet (ft)', factor: 0.3048 },
    { id: 'yd', label: 'Yards (yd)', factor: 0.9144 }, { id: 'mi', label: 'Miles (mi)', factor: 1609.344 },
    { id: 'nmi', label: 'Nautical miles (nmi)', factor: 1852 },
  ] },
  { id: 'area', label: 'Area', base: 'm²', defaults: ['m2', 'ft2'], example: 50, units: [
    { id: 'mm2', label: 'Square millimetres (mm²)', factor: 1e-6 }, { id: 'cm2', label: 'Square centimetres (cm²)', factor: 1e-4 },
    { id: 'm2', label: 'Square metres (m²)', factor: 1 }, { id: 'ha', label: 'Hectares (ha)', factor: 1e4 },
    { id: 'km2', label: 'Square kilometres (km²)', factor: 1e6 }, { id: 'in2', label: 'Square inches (in²)', factor: 0.00064516 },
    { id: 'ft2', label: 'Square feet (ft²)', factor: 0.09290304 }, { id: 'yd2', label: 'Square yards (yd²)', factor: 0.83612736 },
    { id: 'ac', label: 'Acres (ac)', factor: 4046.8564224 }, { id: 'mi2', label: 'Square miles (mi²)', factor: 2589988.110336 },
  ] },
  { id: 'volume', label: 'Volume', base: 'L', defaults: ['L', 'galus'], example: 20, units: [
    { id: 'mL', label: 'Millilitres (mL)', factor: 0.001 }, { id: 'L', label: 'Litres (L)', factor: 1 },
    { id: 'm3', label: 'Cubic metres (m³)', factor: 1000 }, { id: 'cm3', label: 'Cubic centimetres (cm³)', factor: 0.001 },
    { id: 'in3', label: 'Cubic inches (in³)', factor: 0.016387064 }, { id: 'ft3', label: 'Cubic feet (ft³)', factor: 28.316846592 },
    { id: 'flozus', label: 'US fluid ounces', factor: US_GAL / 128 }, { id: 'ptus', label: 'US pints', factor: US_GAL / 8 },
    { id: 'qtus', label: 'US quarts', factor: US_GAL / 4 }, { id: 'galus', label: 'US gallons', factor: US_GAL },
    { id: 'flozuk', label: 'Imperial fluid ounces', factor: IMP_GAL / 160 }, { id: 'ptuk', label: 'Imperial pints', factor: IMP_GAL / 8 },
    { id: 'galuk', label: 'Imperial gallons', factor: IMP_GAL },
  ] },
  { id: 'weight', label: 'Weight', base: 'kg', defaults: ['kg', 'lb'], example: 70, units: [
    { id: 'mg', label: 'Milligrams (mg)', factor: 1e-6 }, { id: 'g', label: 'Grams (g)', factor: 0.001 },
    { id: 'kg', label: 'Kilograms (kg)', factor: 1 }, { id: 't', label: 'Tonnes (t)', factor: 1000 },
    { id: 'ct', label: 'Carats (ct)', factor: 0.0002 }, { id: 'oz', label: 'Ounces (oz)', factor: LB / 16 },
    { id: 'lb', label: 'Pounds (lb)', factor: LB }, { id: 'st', label: 'Stones (st)', factor: LB * 14 },
    { id: 'tonus', label: 'US short tons', factor: LB * 2000 }, { id: 'tonuk', label: 'Imperial long tons', factor: LB * 2240 },
    { id: 'ozt', label: 'Troy ounces (oz t)', factor: 0.0311034768 },
  ] },
  { id: 'temperature', label: 'Temperature', base: 'K', defaults: ['C', 'F'], example: 37, units: [
    { id: 'C', label: 'Celsius (°C)', factor: 1 }, { id: 'F', label: 'Fahrenheit (°F)', factor: 1 },
    { id: 'K', label: 'Kelvin (K)', factor: 1 }, { id: 'R', label: 'Rankine (°R)', factor: 1 },
  ] },
  { id: 'speed', label: 'Speed', base: 'm/s', defaults: ['kmh', 'mph'], example: 100, units: [
    { id: 'ms', label: 'Metres per second (m/s)', factor: 1 }, { id: 'kmh', label: 'Kilometres per hour (km/h)', factor: 1 / 3.6 },
    { id: 'mph', label: 'Miles per hour (mph)', factor: 0.44704 }, { id: 'fts', label: 'Feet per second (ft/s)', factor: 0.3048 },
    { id: 'kn', label: 'Knots (kn)', factor: 1852 / 3600 },
  ] },
  { id: 'time', label: 'Time', base: 's', defaults: ['h', 'min'], example: 2.5, units: [
    { id: 'ms', label: 'Milliseconds (ms)', factor: 0.001 }, { id: 's', label: 'Seconds (s)', factor: 1 },
    { id: 'min', label: 'Minutes (min)', factor: 60 }, { id: 'h', label: 'Hours (h)', factor: 3600 },
    { id: 'd', label: 'Days', factor: 86400 }, { id: 'wk', label: 'Weeks', factor: 604800 },
    { id: 'mo', label: 'Months (average, 30.4375 days)', factor: 2629800 },
    { id: 'yr', label: 'Years (average, 365.25 days)', factor: 31557600 },
  ] },
  { id: 'data', label: 'Data size', base: 'B', defaults: ['GB', 'GiB'], example: 500, units: [
    { id: 'bit', label: 'Bits', factor: 1 / 8 }, { id: 'B', label: 'Bytes (B)', factor: 1 },
    { id: 'kB', label: 'Kilobytes, kB (1000 bytes)', factor: 1e3 }, { id: 'MB', label: 'Megabytes, MB (1000² bytes)', factor: 1e6 },
    { id: 'GB', label: 'Gigabytes, GB (1000³ bytes)', factor: 1e9 }, { id: 'TB', label: 'Terabytes, TB (1000⁴ bytes)', factor: 1e12 },
    { id: 'PB', label: 'Petabytes, PB (1000⁵ bytes)', factor: 1e15 },
    { id: 'KiB', label: 'Kibibytes, KiB (1024 bytes)', factor: 1024 }, { id: 'MiB', label: 'Mebibytes, MiB (1024² bytes)', factor: 1024 ** 2 },
    { id: 'GiB', label: 'Gibibytes, GiB (1024³ bytes)', factor: 1024 ** 3 }, { id: 'TiB', label: 'Tebibytes, TiB (1024⁴ bytes)', factor: 1024 ** 4 },
    { id: 'PiB', label: 'Pebibytes, PiB (1024⁵ bytes)', factor: 1024 ** 5 },
    { id: 'kbit', label: 'Kilobits, kbit (1000 bits)', factor: 125 }, { id: 'Mbit', label: 'Megabits, Mbit (1000² bits)', factor: 125e3 },
    { id: 'Gbit', label: 'Gigabits, Gbit (1000³ bits)', factor: 125e6 },
  ] },
  { id: 'pressure', label: 'Pressure', base: 'Pa', defaults: ['bar', 'psi'], example: 2.2, units: [
    { id: 'Pa', label: 'Pascals (Pa)', factor: 1 }, { id: 'hPa', label: 'Hectopascals (hPa)', factor: 100 },
    { id: 'kPa', label: 'Kilopascals (kPa)', factor: 1000 }, { id: 'MPa', label: 'Megapascals (MPa)', factor: 1e6 },
    { id: 'bar', label: 'Bar', factor: 1e5 }, { id: 'mbar', label: 'Millibar (mbar)', factor: 100 },
    { id: 'atm', label: 'Standard atmospheres (atm)', factor: 101325 }, { id: 'torr', label: 'Torr', factor: 101325 / 760 },
    { id: 'mmHg', label: 'Millimetres of mercury (mmHg)', factor: 133.322387415 },
    { id: 'inHg', label: 'Inches of mercury (inHg)', factor: 3386.389 },
    { id: 'psi', label: 'Pounds per square inch (psi)', factor: (LB * G0) / 0.0254 ** 2 },
  ] },
  { id: 'energy', label: 'Energy', base: 'J', defaults: ['kcal', 'kJ'], example: 2000, units: [
    { id: 'J', label: 'Joules (J)', factor: 1 }, { id: 'kJ', label: 'Kilojoules (kJ)', factor: 1000 },
    { id: 'MJ', label: 'Megajoules (MJ)', factor: 1e6 }, { id: 'cal', label: 'Calories, thermochemical (cal)', factor: 4.184 },
    { id: 'kcal', label: 'Kilocalories, food Calories (kcal)', factor: 4184 }, { id: 'Wh', label: 'Watt hours (Wh)', factor: 3600 },
    { id: 'kWh', label: 'Kilowatt hours (kWh)', factor: 3.6e6 }, { id: 'BTU', label: 'British thermal units, IT (BTU)', factor: 1055.05585262 },
    { id: 'eV', label: 'Electronvolts (eV)', factor: 1.602176634e-19 }, { id: 'ftlbf', label: 'Foot pounds force (ft·lbf)', factor: 0.3048 * LB * G0 },
  ] },
  { id: 'cooking', label: 'Cooking', base: 'mL', defaults: ['cupus', 'mL'], example: 2, units: [
    { id: 'mL', label: 'Millilitres (mL)', factor: 1 }, { id: 'L', label: 'Litres (L)', factor: 1000 },
    { id: 'tspus', label: 'US teaspoons (tsp)', factor: (US_GAL * 1000) / 768 }, { id: 'tbspus', label: 'US tablespoons (tbsp)', factor: (US_GAL * 1000) / 256 },
    { id: 'flozus', label: 'US fluid ounces', factor: (US_GAL * 1000) / 128 }, { id: 'cupus', label: 'US cups', factor: (US_GAL * 1000) / 16 },
    { id: 'ptus', label: 'US pints', factor: (US_GAL * 1000) / 8 },
    { id: 'tspm', label: 'Metric teaspoons (5 mL)', factor: 5 }, { id: 'tbspm', label: 'Metric tablespoons (15 mL)', factor: 15 },
    { id: 'tbspau', label: 'Australian tablespoons (20 mL)', factor: 20 }, { id: 'cupm', label: 'Metric cups (250 mL)', factor: 250 },
    { id: 'ptuk', label: 'Imperial pints', factor: (IMP_GAL * 1000) / 8 },
  ] },
];

export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id);

function toKelvin(v: number, u: string): number {
  if (u === 'C') return v + 273.15;
  if (u === 'F') return ((v - 32) * 5) / 9 + 273.15;
  if (u === 'R') return (v * 5) / 9;
  return v;
}
function fromKelvin(k: number, u: string): number {
  if (u === 'C') return k - 273.15;
  if (u === 'F') return ((k - 273.15) * 9) / 5 + 32;
  if (u === 'R') return (k * 9) / 5;
  return k;
}

/** Convert a value between two units of a category. Null for an unknown unit. */
export function convert(value: number, cat: string, from: string, to: string): number | null {
  const c = categoryById(cat);
  if (!c) return null;
  if (cat === 'temperature') {
    if (!c.units.some((u) => u.id === from) || !c.units.some((u) => u.id === to)) return null;
    return clean(fromKelvin(toKelvin(value, from), to));
  }
  const f = c.units.find((u) => u.id === from), t = c.units.find((u) => u.id === to);
  if (!f || !t) return null;
  if (f === t) return value;
  return clean((value * f.factor) / t.factor);
}

/** Round away floating point noise (15 significant digits). */
export const clean = (x: number) => (x === 0 ? 0 : Number(x.toPrecision(15)));

/** Below absolute zero? Only meaningful for temperature. */
export function belowAbsoluteZero(value: number, unit: string): boolean {
  return toKelvin(value, unit) < -1e-9;
}

/** Display: up to 10 significant digits, grouped, scientific for very large or small values. */
export function formatNumber(x: number, sig = 10): string {
  if (!Number.isFinite(x)) return '';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e15 || a < 1e-6) {
    const [m, e] = x.toExponential(sig - 1).split('e');
    return `${m.replace(/\.?0+$/, '')} × 10^${Number(e)}`;
  }
  const r = Number(x.toPrecision(sig));
  const [int, frac = ''] = Math.abs(r).toFixed(Math.max(0, sig - 1 - Math.floor(Math.log10(Math.abs(r))))).split('.');
  const f = frac.replace(/0+$/, '');
  return `${r < 0 ? '-' : ''}${Number(int).toLocaleString('en-US')}${f ? `.${f}` : ''}`;
}

/** Parse "1,234.5", "1e3", "-40". */
export function parseNumber(s: string): number | null {
  const t = s.trim().replace(/[,_\s]/g, '');
  if (!t || !/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
