/** Paints the levels, stamps and badges card (components/Passport.astro) from this browser's progress. */
import { getProgress, isEnabled, onProgressChange } from './progress';

export function initPassport(): void {
  const card = document.querySelector<HTMLElement>('[data-passport]');
  if (!card) return;
  const paint = () => {
    card.hidden = !isEnabled();
    if (card.hidden) return;
    const p = getProgress();
    const prevAt = 3 * (p.level - 1) ** 2;
    const pct = p.jobs ? Math.round(((p.jobs - prevAt) / (p.nextAt - prevAt)) * 100) : 0;
    card.querySelector('[data-pp-level]')!.textContent = `Level ${p.level}`;
    const bar = card.querySelector<HTMLElement>('[data-pp-bar]')!;
    bar.setAttribute('aria-valuemin', String(prevAt));
    bar.setAttribute('aria-valuemax', String(p.nextAt));
    bar.setAttribute('aria-valuenow', String(p.jobs));
    card.querySelector<HTMLElement>('[data-pp-fill]')!.style.width = `${pct}%`;
    const left = p.nextAt - p.jobs;
    card.querySelector('[data-pp-sub]')!.textContent = p.jobs
      ? `${left} more ${left === 1 ? 'job' : 'jobs'} to level ${p.level + 1}. ${p.cats.length} of 12 sections stamped.`
      : 'Finish a job in any tool to collect your first stamp.';
    card.querySelector('[data-pp-jobs]')!.textContent = `${p.jobs} ${p.jobs === 1 ? 'job' : 'jobs'} done`;
    const streak = card.querySelector<HTMLElement>('[data-pp-streak]')!;
    streak.hidden = p.streak < 2;
    streak.textContent = `${p.streak} day streak`;
    card.querySelectorAll<HTMLElement>('[data-stamp]').forEach((a) => {
      const on = p.cats.includes(a.dataset.stamp || '');
      a.classList.toggle('is-stamped', on);
      a.querySelector('[data-stamp-state]')!.textContent = on ? ', stamped' : ', not stamped yet';
    });
    card.querySelectorAll<HTMLElement>('[data-badge]').forEach((m) => {
      const on = p.badges.includes(m.dataset.badge || '');
      m.classList.toggle('is-earned', on);
      m.querySelector('[data-badge-state]')!.textContent = `${m.title}, ${on ? 'earned' : 'not earned yet'}`;
    });
  };
  onProgressChange(paint);
  paint();
}
