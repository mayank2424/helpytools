/** Sample (made up) tabular data for testing imports, demos and designs. Everything is random; no real people. */
export type FieldKind = 'id' | 'first' | 'last' | 'name' | 'email' | 'city' | 'country' | 'company' | 'date' | 'amount' | 'integer' | 'boolean' | 'uuid' | 'status';
export const FIELDS: { kind: FieldKind; label: string; header: string }[] = [
  { kind: 'id', label: 'ID (1, 2, 3)', header: 'id' }, { kind: 'name', label: 'Full name', header: 'name' }, { kind: 'first', label: 'First name', header: 'first_name' },
  { kind: 'last', label: 'Last name', header: 'last_name' }, { kind: 'email', label: 'Email', header: 'email' }, { kind: 'company', label: 'Company', header: 'company' },
  { kind: 'city', label: 'City', header: 'city' }, { kind: 'country', label: 'Country', header: 'country' }, { kind: 'date', label: 'Date', header: 'date' },
  { kind: 'amount', label: 'Amount (2 decimals)', header: 'amount' }, { kind: 'integer', label: 'Whole number', header: 'quantity' }, { kind: 'boolean', label: 'True or false', header: 'active' },
  { kind: 'status', label: 'Status', header: 'status' }, { kind: 'uuid', label: 'UUID', header: 'uuid' },
];

const FIRST = 'Asha Leo Mina Sam Noor Ravi Elena Kofi Yuki Omar Lucia Arjun Zoe Mateo Priya Jonas Amara Chen Sofia Tariq Ines Dev Hana Luca Maya Idris Clara Viktor Anya Theo'.split(' ');
const LAST = 'Rao Martin Park Lee Khan Silva Novak Mensah Tanaka Haddad Costa Mehta Brooks Garcia Nair Weber Okafor Wang Rossi Aziz Duarte Shah Sato Bianchi Cohen Bello Fischer Petrov Ivanova Laurent'.split(' ');
const CITY: [string, string][] = [['Pune', 'India'], ['Delhi', 'India'], ['Mumbai', 'India'], ['Toronto', 'Canada'], ['Lisbon', 'Portugal'], ['Berlin', 'Germany'], ['Osaka', 'Japan'], ['Lagos', 'Nigeria'], ['Austin', 'United States'], ['Leeds', 'United Kingdom'], ['Lyon', 'France'], ['Cairo', 'Egypt'], ['Lima', 'Peru'], ['Seoul', 'South Korea'], ['Sydney', 'Australia']];
const COMPANY_A = 'North Bright Paper Blue Kind Open River Stone Quiet Swift Amber Cedar'.split(' ');
const COMPANY_B = 'Labs Works Studio Foods Systems Supply Health Travel Books Energy'.split(' ');
const STATUS = ['paid', 'pending', 'refunded', 'cancelled'];

/** Small seeded random number generator, so the same seed gives the same table. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function generate(kinds: FieldKind[], count: number, seed = Date.now()): string[][] {
  const r = rng(seed);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(r() * 16).toString(16)).join('');
  const header = kinds.map((k, i) => { const base = FIELDS.find((f) => f.kind === k)!.header; const n = kinds.slice(0, i).filter((x) => x === k).length; return n ? `${base}_${n + 1}` : base; });
  const rows: string[][] = [header];
  const n = Math.max(0, Math.min(10000, Math.floor(count)));
  for (let i = 1; i <= n; i++) {
    const first = pick(FIRST), last = pick(LAST), place = pick(CITY);
    rows.push(kinds.map((k) => {
      switch (k) {
        case 'id': return String(i);
        case 'first': return first;
        case 'last': return last;
        case 'name': return `${first} ${last}`;
        case 'email': return `${first}.${last}${Math.floor(r() * 90) + 10}@example.com`.toLowerCase();
        case 'city': return place[0];
        case 'country': return place[1];
        case 'company': return `${pick(COMPANY_A)} ${pick(COMPANY_B)}`;
        case 'date': { const d = new Date(Date.UTC(2024, 0, 1) + Math.floor(r() * 730) * 86400000); return d.toISOString().slice(0, 10); }
        case 'amount': return (Math.round(r() * 500000) / 100).toFixed(2);
        case 'integer': return String(Math.floor(r() * 100) + 1);
        case 'boolean': return r() < 0.5 ? 'true' : 'false';
        case 'status': return pick(STATUS);
        case 'uuid': return `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[Math.floor(r() * 4)]}${hex(3)}-${hex(12)}`;
      }
    }));
  }
  return rows;
}
