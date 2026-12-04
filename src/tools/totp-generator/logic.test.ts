import { describe, it, expect } from 'vitest';
import { hotp, totp, base32Decode, base32Encode, parseOtpauth, secondsLeft, type Algo } from './logic';

const ascii = (s: string) => new TextEncoder().encode(s);
// RFC 6238 Appendix B seeds: the ASCII string "1234567890" repeated to 20, 32 and 64 bytes.
const SEED: Record<Algo, Uint8Array> = {
  'SHA-1': ascii('12345678901234567890'),
  'SHA-256': ascii('12345678901234567890123456789012'),
  'SHA-512': ascii('1234567890123456789012345678901234567890123456789012345678901234'),
};
const VECTORS: [number, string, Algo][] = [
  [59, '94287082', 'SHA-1'], [59, '46119246', 'SHA-256'], [59, '90693936', 'SHA-512'],
  [1111111109, '07081804', 'SHA-1'], [1111111109, '68084774', 'SHA-256'], [1111111109, '25091201', 'SHA-512'],
  [1111111111, '14050471', 'SHA-1'], [1111111111, '67062674', 'SHA-256'], [1111111111, '99943326', 'SHA-512'],
  [1234567890, '89005924', 'SHA-1'], [1234567890, '91819424', 'SHA-256'], [1234567890, '93441116', 'SHA-512'],
  [2000000000, '69279037', 'SHA-1'], [2000000000, '90698825', 'SHA-256'], [2000000000, '38618901', 'SHA-512'],
  [20000000000, '65353130', 'SHA-1'], [20000000000, '77737706', 'SHA-256'], [20000000000, '47863826', 'SHA-512'],
];

describe('TOTP', () => {
  it('matches every RFC 6238 test vector', async () => {
    for (const [t, code, algo] of VECTORS) expect(await totp({ secret: SEED[algo], algo, digits: 8, period: 30 }, t), `${algo} at ${t}`).toBe(code);
  });
  it('matches RFC 4226 HOTP vectors (6 digits)', async () => {
    const want = ['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489'];
    for (let c = 0; c < 10; c++) expect(await hotp(SEED['SHA-1'], c, 6)).toBe(want[c]);
  });
  it('base32 round trip and errors', () => {
    expect(base32Encode(SEED['SHA-1'])).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect([...base32Decode('gezd gnbv gy3t qojq gezd gnbv gy3t qojq')]).toEqual([...SEED['SHA-1']]);
    expect(() => base32Decode('ABC1')).toThrow('"1", which is not a base32 character');
    expect(() => base32Decode('')).toThrow('Enter the secret key.');
  });
  it('parses otpauth links', () => {
    const r = parseOtpauth('otpauth://totp/ACME%20Co:jane@example.com?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=ACME%20Co&algorithm=SHA256&digits=8&period=60');
    expect(r.issuer).toBe('ACME Co'); expect(r.account).toBe('jane@example.com');
    expect(r.algo).toBe('SHA-256'); expect(r.digits).toBe(8); expect(r.period).toBe(60);
    expect([...r.secret]).toEqual([...SEED['SHA-1']]);
    expect(parseOtpauth('otpauth://totp/Example?secret=JBSWY3DPEHPK3PXP').account).toBe('Example');
    expect(() => parseOtpauth('otpauth://hotp/x?secret=JBSWY3DPEHPK3PXP&counter=1')).toThrow('HOTP');
    expect(() => parseOtpauth('otpauth://totp/x?issuer=a')).toThrow('no secret=');
    expect(() => parseOtpauth('https://example.com')).toThrow('otpauth://');
  });
  it('countdown', () => {
    expect(secondsLeft(59, 30)).toBe(1);
    expect(secondsLeft(60, 30)).toBe(30);
    expect(secondsLeft(61.5, 60)).toBe(59);
  });
});
