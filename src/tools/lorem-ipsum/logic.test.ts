import { describe, it, expect } from 'vitest';
import { generate, seeded } from './logic';

describe('lorem ipsum', () => {
  it('is repeatable with the same seed', () => {
    expect(generate({ unit: 'paragraphs', count: 2 }, seeded(5))).toBe(generate({ unit: 'paragraphs', count: 2 }, seeded(5)));
  });
  it('makes the requested amount', () => {
    expect(generate({ unit: 'words', count: 7 }, seeded(1)).split(' ')).toHaveLength(7);
    expect(generate({ unit: 'paragraphs', count: 3 }, seeded(1)).split('\n\n')).toHaveLength(3);
    expect(generate({ unit: 'items', count: 4 }, seeded(1)).split('\n')).toHaveLength(4);
    expect(generate({ unit: 'sentences', count: 3 }, seeded(1)).match(/\./g)).toHaveLength(3);
  });
  it('starts classic and wraps HTML', () => {
    expect(generate({ unit: 'words', count: 5, startClassic: true }, seeded(1))).toBe('Lorem ipsum dolor sit amet.');
    expect(generate({ unit: 'sentences', count: 1, startClassic: true, html: true }, seeded(1))).toBe('<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>');
    const ul = generate({ unit: 'items', count: 2, startClassic: true, html: true }, seeded(1));
    expect(ul.startsWith('<ul>\n  <li>Lorem ipsum dolor sit amet</li>\n  <li>')).toBe(true);
  });
});
