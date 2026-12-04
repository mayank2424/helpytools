import { describe, it, expect } from 'vitest';
import { calc, calcV4, calcV6, parseIPv6, v6Compressed, v6Expanded, groupDigits } from './logic';

describe('cidr calculator', () => {
  it('IPv4 /24', () => {
    expect(calcV4('192.168.1.130/24')).toEqual({
      version: 4, address: '192.168.1.130', prefix: 24, netmask: '255.255.255.0', wildcard: '0.0.0.255', network: '192.168.1.0', broadcast: '192.168.1.255',
      firstHost: '192.168.1.1', lastHost: '192.168.1.254', usable: 254, total: 256, type: 'Private (RFC 1918)', binaryMask: '11111111.11111111.11111111.00000000', cidr: '192.168.1.0/24', note: undefined,
    });
  });
  it('odd prefixes and masks', () => {
    expect(calcV4('10.20.30.40/13')).toMatchObject({ network: '10.16.0.0', broadcast: '10.23.255.255', usable: 524286, netmask: '255.248.0.0' });
    expect(calcV4('172.16.5.4 255.255.255.240')).toMatchObject({ prefix: 28, network: '172.16.5.0', lastHost: '172.16.5.14', usable: 14 });
    expect(calcV4('8.8.8.8/255.255.0.0')).toMatchObject({ prefix: 16, type: 'Public' });
    expect(calcV4('0.0.0.0/0')).toMatchObject({ total: 4294967296, usable: 4294967294, broadcast: '255.255.255.255' });
  });
  it('/31 and /32', () => {
    expect(calcV4('10.0.0.1/31')).toMatchObject({ network: '10.0.0.0', firstHost: '10.0.0.0', lastHost: '10.0.0.1', usable: 2, broadcast: null });
    expect(calcV4('1.2.3.4')).toMatchObject({ prefix: 32, usable: 1, total: 1, firstHost: '1.2.3.4', lastHost: '1.2.3.4', broadcast: null });
  });
  it('IPv4 errors', () => {
    expect(calcV4('300.1.1.1/24')).toEqual({ error: '300 is too big for an IPv4 part. Each part must be 0 to 255.' });
    expect(calcV4('10.0.0.0/33')).toEqual({ error: '/33 is not a valid IPv4 prefix. It must be 0 to 32.' });
    expect(calcV4('10.0.0.0 255.0.255.0')).toEqual({ error: '255.0.255.0 is not a valid subnet mask: its 1 bits must all come first, like 255.255.255.0.' });
    expect(calcV4('10.01.0.0/8')).toEqual({ error: '"01" has a leading zero, which some tools read as octal. Write it without the zero.' });
    expect(calcV4('hello')).toEqual({ error: 'hello is not an IPv4 address. It should be four numbers from 0 to 255 separated by dots, like 192.168.1.10.' });
  });
  it('IPv6 parse and print', () => {
    expect(v6Expanded(parseIPv6('2001:db8::1') as bigint)).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
    expect(v6Compressed(parseIPv6('2001:0db8:0000:0000:0001:0000:0000:0001') as bigint)).toBe('2001:db8::1:0:0:1');
    expect(v6Compressed(parseIPv6('2001:db8:0:1:1:1:1:1') as bigint)).toBe('2001:db8:0:1:1:1:1:1');
    expect(v6Compressed(parseIPv6('::') as bigint)).toBe('::');
    expect(v6Compressed(parseIPv6('::ffff:192.0.2.1') as bigint)).toBe('::ffff:c000:201');
    expect(v6Compressed(parseIPv6('fe80::1%en0') as bigint)).toBe('fe80::1');
    expect(v6Compressed(parseIPv6('64:ff9b::192.0.2.33') as bigint)).toBe('64:ff9b::c000:221');
    expect(v6Compressed(parseIPv6('1:2:3:4:5:6:1.2.3.4') as bigint)).toBe('1:2:3:4:5:6:102:304');
    expect(parseIPv6('1:2:3:4:5:6:7:1.2.3.4')).toMatchObject({ error: expect.any(String) });
    expect(parseIPv6('1::2::3')).toEqual({ error: '1::2::3 is not a valid IPv6 address. It should look like 2001:db8::1.' });
    expect(parseIPv6('12345::')).toMatchObject({ error: expect.any(String) });
  });
  it('IPv6 networks', () => {
    expect(calcV6('2001:db8:abcd:12::5/48')).toEqual({
      version: 6, address: '2001:db8:abcd:12::5', expanded: '2001:0db8:abcd:0012:0000:0000:0000:0005', prefix: 48, network: '2001:db8:abcd::', first: '2001:db8:abcd::',
      last: '2001:db8:abcd:ffff:ffff:ffff:ffff:ffff', total: '1208925819614629174706176', type: 'Documentation (RFC 3849)', cidr: '2001:db8:abcd::/48',
    });
    expect(calcV6('fe80::1/64')).toMatchObject({ type: 'Link-local', total: '18446744073709551616' });
    expect(calcV6('::/0')).toMatchObject({ total: '340282366920938463463374607431768211456', type: 'Unspecified' });
    expect(calc('fd12:3456::/7')).toMatchObject({ type: 'Unique local (RFC 4193)', network: 'fc00::' });
    expect(calc('')).toBe(null);
    expect(groupDigits('18446744073709551616')).toBe('18,446,744,073,709,551,616');
  });
});
