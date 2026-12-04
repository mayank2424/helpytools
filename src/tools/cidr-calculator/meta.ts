import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'cidr-calculator',
  added: '2026-12-02',
  name: 'CIDR and subnet calculator',
  category: 'dev',
  summary: 'Type an IP with a prefix or mask to get the network, broadcast, host range, host count, netmask and wildcard. IPv6 works too.',
  keywords: ['cidr', 'subnet calculator', 'ip calculator', 'subnet mask', 'netmask', 'ipv4', 'ipv6', 'network address', 'broadcast address', 'wildcard mask', 'ip range', 'host count', 'cidr to range'],
  wave: 1,
  steps: [
    'Type an address with a prefix, like 192.168.1.10/24, or with a mask, like 10.0.0.5 255.255.255.0.',
    'Read the network, broadcast, first and last host, and how many hosts fit.',
    'Copy any value, or paste an IPv6 prefix such as 2001:db8::/32 for its range and size.',
  ],
  faq: [
    { q: 'Why are there 2 fewer usable hosts than addresses?', a: 'In an IPv4 subnet the first address names the network and the last is the broadcast address, so neither can be given to a host. The exceptions are /31, used for point-to-point links where both addresses are usable (RFC 3021), and /32, a single host.' },
    { q: 'What is a wildcard mask?', a: 'The inverse of the netmask: 0 bits must match and 1 bits can be anything. Cisco access lists and OSPF use it. For a /24 the netmask is 255.255.255.0 and the wildcard is 0.0.0.255.' },
    { q: 'How does IPv6 differ?', a: 'IPv6 has no broadcast address, so the range runs from the network address to the last address. Subnets are usually /64, which holds 18,446,744,073,709,551,616 addresses.' },
  ],
};
