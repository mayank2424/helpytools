import { describe, it, expect } from 'vitest';
import { convert, detect, parse } from './logic';

const SAMPLE = '{"name":"fnrow","port":8080,"tags":["fast","private"],"db":{"host":"localhost","ssl":true}}';

describe('json converter', () => {
  it('JSON to YAML', async () => {
    expect((await convert(SAMPLE, 'json', 'yaml')).text).toBe('name: fnrow\nport: 8080\ntags:\n  - fast\n  - private\ndb:\n  host: localhost\n  ssl: true\n');
  });
  it('JSON to TOML', async () => {
    expect((await convert(SAMPLE, 'json', 'toml')).text).toBe('name = "fnrow"\nport = 8080\ntags = [ "fast", "private" ]\n\n[db]\nhost = "localhost"\nssl = true\n');
  });
  it('JSON to XML wraps several keys in a root', async () => {
    const r = await convert(SAMPLE, 'json', 'xml');
    expect(r.text).toBe('<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <name>fnrow</name>\n  <port>8080</port>\n  <tags>fast</tags>\n  <tags>private</tags>\n  <db>\n    <host>localhost</host>\n    <ssl>true</ssl>\n  </db>\n</root>\n');
    expect(r.notes[0]).toMatch(/wrapped in <root>/);
  });
  it('XML with attributes to JSON', async () => {
    const r = await convert('<?xml version="1.0"?><order id="7"><item sku="A">Mug</item><zip>007</zip></order>', 'xml', 'json');
    expect(JSON.parse(r.text)).toEqual({ order: { item: { '#text': 'Mug', '@sku': 'A' }, zip: '007', '@id': '7' } });
  });
  it('YAML and TOML to JSON', async () => {
    expect(JSON.parse((await convert('a: 1\nb: [x, y]\nc: yes\nd: 2026-01-01\n', 'yaml', 'json')).text)).toEqual({ a: 1, b: ['x', 'y'], c: 'yes', d: '2026-01-01' });
    expect(JSON.parse((await convert('title = "t"\n[owner]\nname = "Asha"\n', 'toml', 'json')).text)).toEqual({ title: 't', owner: { name: 'Asha' } });
  });
  it('TOML drops nulls with a note and refuses lists', async () => {
    const r = await convert('{"a":1,"b":null}', 'json', 'toml');
    expect(r.text).toBe('a = 1\n');
    expect(r.notes[0]).toBe('TOML has no null value, so this key was left out: b.');
    await expect(convert('[1,2]', 'json', 'toml')).rejects.toThrow('TOML needs an object');
  });
  it('errors carry line and column', async () => {
    await expect(parse('{"a":1,}', 'json')).rejects.toThrow("Invalid JSON at line 1, column 7: Trailing comma: remove the ',' before '}'.");
    await expect(parse('a: [1,2\nb: 3', 'yaml')).rejects.toThrow(/^Invalid YAML at line 2, column 1/);
    await expect(parse('a = = 1', 'toml')).rejects.toThrow('Invalid TOML at line 1, column 5: invalid value.');
    await expect(parse('<a><b></a>', 'xml')).rejects.toThrow(/^Invalid XML at line 1, column 7: Expected closing tag 'b'/);
    await expect(parse('  ', 'json')).rejects.toThrow('The input is empty.');
  });
  it('detects formats', () => {
    expect(detect(' {"a":1}')).toBe('json');
    expect(detect('<a/>')).toBe('xml');
    expect(detect('# c\n[server]\nport = 1')).toBe('toml');
    expect(detect('title = "x"')).toBe('toml');
    expect(detect('name: x\nlist:\n  - 1')).toBe('yaml');
  });
});
