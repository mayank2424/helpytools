import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { optimize } from 'svgo';
import { svgoConfig, DEFAULTS, parseErrorMessage } from './logic';

const logo = readFileSync(join(process.cwd(), 'tests/fixtures/image/logo.svg'), 'utf8');

describe('svg optimizer config', () => {
  it('shrinks the fixture and keeps the viewBox', () => {
    const out = optimize(logo, svgoConfig(DEFAULTS) as never).data;
    expect(out.length).toBeLessThan(logo.length / 2);
    expect(out).toContain('viewBox="0 0 120 80"');
    expect(out).not.toContain('metadata');
    expect(out).not.toContain('Generator');
    expect(out).toContain('width="120"');
  });
  it('can drop width and height', () => {
    const out = optimize(logo, svgoConfig({ ...DEFAULTS, removeDimensions: true }) as never).data;
    expect(out).not.toContain('width="120"');
    expect(out).toContain('viewBox');
  });
  it('keeps ids when asked', () => {
    expect(optimize(logo, svgoConfig({ ...DEFAULTS, ids: false }) as never).data).toContain('id="layer_1"');
  });
  it('words parse errors', () => {
    expect(parseErrorMessage('a.svg', 'SvgoParserError: <input>:1:1: Non-whitespace before first tag.\nmore')).toBe('a.svg is not valid SVG (<input>:1:1: Non-whitespace before first tag.).');
  });
});
