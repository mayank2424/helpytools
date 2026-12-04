import { describe, it, expect } from 'vitest';
import { decodeJwt, b64urlDecode } from './logic';

const T = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDM2MDB9.zwT7fGpdLvDRQ-i3-OlD3hEizJqDzB2F902P0g2jKNs';

describe('jwt decoder', () => {
  it('decodes header, payload and dates', () => {
    const d = decodeJwt(`Bearer ${T}`, 1700001800000, 'UTC');
    expect(d.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(d.payload).toEqual({ sub: '1', iat: 1700000000, exp: 1700003600 });
    expect(d.signature).toBe('zwT7fGpdLvDRQ-i3-OlD3hEizJqDzB2F902P0g2jKNs');
    expect(d.claims[1]).toEqual({ key: 'iat', label: 'Issued at', value: '1700000000', date: { local: 'Tue, 2023-11-14 22:13:20 GMT', utc: '2023-11-14T22:13:20.000Z', relative: '30 minutes ago' } });
    expect(d.status).toEqual({ kind: 'valid', text: 'Not expired: expires in 30 minutes' });
  });
  it('expired, not yet valid, no expiry', () => {
    expect(decodeJwt(T, 1700007200000).status).toEqual({ kind: 'expired', text: 'Expired 1 hour ago' });
    const b = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
    expect(decodeJwt(`${b({ alg: 'none' })}.${b({ nbf: 2000000000 })}.`, 1700000000000).status.kind).toBe('notyet');
    expect(decodeJwt(`${b({ alg: 'none' })}.${b({ a: 1 })}.`, 0).status.kind).toBe('noexp');
  });
  it('unicode payload', () => {
    const p = btoa(String.fromCharCode(...new TextEncoder().encode('{"name":"Zoë"}'))).replace(/=+$/, '');
    expect(decodeJwt(`eyJhbGciOiJub25lIn0.${p}.`, 0).payload).toEqual({ name: 'Zoë' });
  });
  it('explains bad tokens', () => {
    expect(() => decodeJwt('abc.def', 0)).toThrow('A JWT has three parts separated by dots (header.payload.signature). This has 2.');
    expect(() => decodeJwt('a.b.c.d.e', 0)).toThrow('encrypted token (JWE');
    expect(() => decodeJwt('###.e30.x', 0)).toThrow('The header is not valid base64url.');
    expect(() => decodeJwt('aGVsbG8.e30.x', 0)).toThrow('The header decodes, but it is not JSON.');
    expect(() => decodeJwt('', 0)).toThrow('Paste a JWT.');
  });
  it('base64url', () => {
    expect(Array.from(b64urlDecode('-_8'))).toEqual([251, 255]);
  });
});
