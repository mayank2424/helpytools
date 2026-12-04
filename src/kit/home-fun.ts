/**
 * The playful parts of the home page: the rotating word in the heading, numbers that count up when they
 * come into view, and the section tabs. Everything reads fine with JavaScript off,
 * and motion stops for visitors who asked for reduced motion.
 */
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setupRotator() {
  const box = document.querySelector<HTMLElement>('[data-rotator]');
  const words = box ? Array.from(box.querySelectorAll<HTMLElement>('.rot__word')) : [];
  if (!box || words.length < 2) return;
  // Split each word into letters once, so the letters can rise one after another.
  words.forEach((w) => {
    const text = w.textContent || '';
    w.textContent = '';
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'rot__ch';
      s.style.setProperty('--i', String(i));
      s.textContent = ch === ' ' ? ' ' : ch;
      w.append(s);
    });
  });
  if (calm()) return;
  let i = 0;
  let timer = 0;
  const step = () => {
    words[i].classList.remove('is-on');
    words[i].classList.add('is-off');
    const prev = words[i];
    window.setTimeout(() => prev.classList.remove('is-off'), 320);
    i = (i + 1) % words.length;
    words[i].classList.add('is-on');
    box.style.setProperty('--c', words[i].style.getPropertyValue('--c'));
  };
  const start = () => { if (!timer) timer = window.setInterval(step, 1900); };
  const stop = () => { window.clearInterval(timer); timer = 0; };
  box.style.setProperty('--c', words[0].style.getPropertyValue('--c'));
  start();
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
}

function setupCountUp() {
  const els = Array.from(document.querySelectorAll<HTMLElement>('[data-count]'));
  if (!els.length || calm() || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target as HTMLElement;
      const end = Number(el.dataset.count) || 0;
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / 1100);
        el.textContent = String(Math.round(end * (1 - (1 - p) ** 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
}

function setupTabs() {
  const list = document.querySelector<HTMLElement>('[data-explore]');
  if (!list) return;
  const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role=tab]'));
  const select = (tab: HTMLButtonElement, focus = false) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls') || '');
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (n === null) return;
      e.preventDefault();
      select(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
  // A link to #cat-pdf opens that tab.
  const fromHash = () => { const t = tabs.find((x) => `#${x.getAttribute('aria-controls')}` === location.hash); if (t) select(t); };
  window.addEventListener('hashchange', fromHash);
  fromHash();
}

export function initHomeFun(): void {
  setupRotator();
  setupCountUp();
  setupTabs();
}
