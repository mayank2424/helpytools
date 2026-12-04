/** Lorem ipsum generator. Pure functions, no DOM. Pass a seeded random for repeatable output. */

export const WORDS = `lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nunc pulvinar sapien ligula viverra orci porta nibh morbi tristique senectus netus malesuada fames ac turpis egestas integer feugiat scelerisque varius vitae semper risus mauris rhoncus aenean vel elementum sagittis purus faucibus ornare suspendisse interdum posuere lorem quam pellentesque nec nam aliquam vestibulum mattis ullamcorper accumsan tortor dignissim convallis tellus at urna condimentum mi massa tempus egestas fringilla phasellus vulputate dui imperdiet proin libero justo laoreet arcu cursus euismod donec ultrices`.split(/\s+/);

export const CLASSIC = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit';

export type Unit = 'paragraphs' | 'sentences' | 'words' | 'items';

/** Small seeded generator (mulberry32) so the same seed gives the same text. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rnd: () => number) => WORDS[Math.floor(rnd() * WORDS.length)];
const between = (rnd: () => number, a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function words(n: number, rnd: () => number): string[] {
  return Array.from({ length: n }, () => pick(rnd));
}

export function sentence(rnd: () => number): string {
  const w = words(between(rnd, 6, 14), rnd);
  if (w.length > 8 && rnd() < 0.5) w[between(rnd, 3, w.length - 4)] += ',';
  return `${cap(w.join(' '))}.`;
}

export function paragraph(rnd: () => number): string {
  return Array.from({ length: between(rnd, 4, 7) }, () => sentence(rnd)).join(' ');
}

export interface LoremOptions { unit: Unit; count: number; startClassic?: boolean; html?: boolean }

export function generate(o: LoremOptions, rnd: () => number): string {
  const n = Math.max(1, Math.min(o.unit === 'words' ? 10000 : 500, Math.floor(o.count) || 1));
  let parts: string[];
  switch (o.unit) {
    case 'words': {
      const w = words(n, rnd);
      if (o.startClassic) { const c = CLASSIC.replace(',', '').toLowerCase().split(' '); for (let i = 0; i < Math.min(n, c.length); i++) w[i] = c[i]; }
      const t = cap(w.join(' '));
      return o.html ? `<p>${t}.</p>` : `${t}.`;
    }
    case 'sentences': parts = Array.from({ length: n }, () => sentence(rnd)); break;
    case 'paragraphs': parts = Array.from({ length: n }, () => paragraph(rnd)); break;
    case 'items': parts = Array.from({ length: n }, () => cap(words(between(rnd, 2, 6), rnd).join(' '))); break;
  }
  if (o.startClassic) {
    if (o.unit === 'items') parts[0] = 'Lorem ipsum dolor sit amet';
    else if (o.unit === 'sentences') parts[0] = `${CLASSIC}.`;
    else parts[0] = `${CLASSIC}. ${parts[0]}`;
  }
  if (o.unit === 'sentences') return o.html ? `<p>${parts.join(' ')}</p>` : parts.join(' ');
  if (o.unit === 'items') return o.html ? `<ul>\n${parts.map((p) => `  <li>${p}</li>`).join('\n')}\n</ul>` : parts.map((p) => `- ${p}`).join('\n');
  return o.html ? parts.map((p) => `<p>${p}</p>`).join('\n\n') : parts.join('\n\n');
}
