import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseBinary, parseXml, parseAny, toXml, toJson, fromJson, PUid, PlistError, kindOf, countValues, type PValue, type PDict } from './logic';

const FIX = join(process.cwd(), 'tests', 'fixtures', 'mac');
const bytes = (n: string) => new Uint8Array(readFileSync(join(FIX, n)));
const onMac = process.platform === 'darwin';

function expectSample(v: PValue) {
  const d = v as PDict;
  expect(d).toBeInstanceOf(Map);
  expect([...d.keys()].sort()).toEqual(['Big', 'Blob', 'Count', 'Created', 'Enabled', 'Hidden', 'Name', 'Nested', 'Ratio', 'Tags']);
  expect(d.get('Name')).toBe('Café & Bar <3');
  expect(d.get('Count')).toBe(-42n);
  expect(d.get('Big')).toBe(9007199254740993n);
  expect(d.get('Ratio')).toBe(0.25);
  expect(d.get('Enabled')).toBe(true);
  expect(d.get('Hidden')).toBe(false);
  expect((d.get('Created') as Date).toISOString()).toBe('2026-11-30T09:15:00.000Z');
  expect([...(d.get('Blob') as Uint8Array)]).toEqual([0, 1, 2, 255]);
  expect(d.get('Tags')).toEqual(['one', '日本']);
  const n = d.get('Nested') as PDict;
  expect(n.get('Empty')).toEqual([]);
  expect((n.get('EmptyDict') as PDict).size).toBe(0);
}

describe('binary plists', () => {
  it('reads every type from a plutil-made bplist00', () => {
    const r = parseAny(bytes('sample-binary.plist'));
    expect(r.format).toBe('binary');
    expectSample(r.value);
    expect(countValues(r.value)).toBe(15);
  });
  it('rejects truncated and corrupt files with a sentence', () => {
    expect(() => parseBinary(bytes('truncated.plist'))).toThrow(PlistError);
    expect(() => parseBinary(bytes('corrupt.plist'))).toThrow(/damaged|truncated|outside/);
    expect(() => parseBinary(new TextEncoder().encode('bplist15' + 'x'.repeat(60)))).toThrow(/Only the common bplist00/);
  });
  it('reads a hand-built bplist with a UID and a 1-byte offset table', () => {
    // dict { "a": UID(5) }: objects 0 dict, 1 "a", 2 uid.
    const objs = [0xd1, 0x01, 0x02, 0x51, 0x61, 0x80, 0x05];
    const body = [...new TextEncoder().encode('bplist00'), ...objs];
    const table = [8, 11, 13];
    const trailer = [0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, body.length];
    const v = parseBinary(new Uint8Array([...body, ...table, ...trailer])) as PDict;
    expect(v.get('a')).toBeInstanceOf(PUid);
    expect((v.get('a') as PUid).value).toBe(5);
    expect(kindOf(v.get('a')!)).toBe('uid');
  });
  it('stops on a reference loop', () => {
    // array [ itself ]
    const body = [...new TextEncoder().encode('bplist00'), 0xa1, 0x00];
    const trailer = [0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, body.length];
    expect(() => parseBinary(new Uint8Array([...body, 8, ...trailer]))).toThrow(/loop/);
  });
});

describe('XML plists', () => {
  it('reads every type', () => {
    const r = parseAny(bytes('sample-xml.plist'));
    expect(r.format).toBe('xml');
    expectSample(r.value);
  });
  it('reports broken XML with a line number', () => {
    expect(() => parseXml(readFileSync(join(FIX, 'broken-xml.plist'), 'utf8'))).toThrow('"12x" is not a whole number (line 5).');
    expect(() => parseXml('{ a = b; }')).toThrow(/old-style/);
    expect(() => parseXml('hello')).toThrow(/not an XML property list/);
    expect(() => parseXml('<plist><dict><string>x</string></dict></plist>')).toThrow(/Expected <key>/);
  });
  it('handles CDATA, comments, entities and self-closing tags', () => {
    const v = parseXml('<plist><!-- c --><dict><key>a</key><string><![CDATA[<b>]]> &#x41;&#66;</string><key>e</key><string/></dict></plist>') as PDict;
    expect(v.get('a')).toBe('<b> AB');
    expect(v.get('e')).toBe('');
  });
});

describe('writing', () => {
  it('round-trips XML and JSON', () => {
    const v = parseAny(bytes('sample-binary.plist')).value;
    expectSample(parseXml(toXml(v)));
    const json = toJson(v);
    expect(json).toContain('"Big": 9007199254740993');
    expect(json).toContain('"Created": { "$date": "2026-11-30T09:15:00Z" }');
    expect(json).toContain('"Blob": { "$data": "AAEC/w==" }');
    expect(json).toContain('"Ratio": 0.25');
    const back = fromJson(json) as PDict;
    expect(back.get('Created')).toEqual(new Date('2026-11-30T09:15:00Z'));
    expect(back.get('Count')).toBe(-42n);
  });
  it('rejects null and broken JSON', () => {
    expect(() => fromJson('{"a": null}')).toThrow('a is null, which property lists cannot hold. Remove it or use an empty string.');
    expect(() => fromJson('{"a": ')).toThrow(/does not parse/);
  });
  it.runIf(onMac)('writes XML that plutil accepts and reads back the same', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fnrow-plist-'));
    const v = parseAny(bytes('sample-xml.plist')).value;
    const xmlPath = join(dir, 'out.plist');
    writeFileSync(xmlPath, toXml(v));
    expect(execFileSync('plutil', ['-lint', xmlPath]).toString()).toContain('OK');
    const binPath = join(dir, 'out.bin.plist');
    execFileSync('plutil', ['-convert', 'binary1', '-o', binPath, xmlPath]);
    expectSample(parseBinary(new Uint8Array(readFileSync(binPath))));
  });
});
