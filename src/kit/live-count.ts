/**
 * The live counter on the home page: the real number of tool pages people have opened since launch, read from the
 * site's own daily totals (/api/count). It is never estimated or padded. The cell stays hidden until the number
 * reaches SHOW_FROM, and stays hidden if the number cannot be read.
 */
export const SHOW_FROM = 1000;
const EVERY_MS = 30_000;

export function initLiveCount(): void {
  const cell = document.querySelector<HTMLElement>('[data-live]');
  const out = cell?.querySelector<HTMLElement>('[data-live-n]');
  if (!cell || !out) return;
  let shown = 0;
  const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const roll = (to: number) => {
    const from = shown;
    shown = to;
    if (calm() || from === 0 && document.hidden) { out.textContent = fmt(to); return; }
    const t0 = performance.now(), ms = from === 0 ? 1200 : 700;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      out.textContent = fmt(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const load = async () => {
    try {
      const res = await fetch('/api/count', { headers: { accept: 'application/json' } });
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return;
      const n = Number((await res.json()).opened);
      if (!Number.isFinite(n) || n < SHOW_FROM) return;
      cell.hidden = false;
      if (n !== shown) roll(n);
    } catch { /* offline or no counter here: keep it hidden */ }
  };
  void load();
  window.setInterval(() => { if (!document.hidden) void load(); }, EVERY_MS);
}
