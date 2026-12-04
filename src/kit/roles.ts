/**
 * Home page toolkits. The cards open their toolkit page. If you have opened one before (the toolkit page remembers
 * it on this device), home marks that card, shows its top tools under the cards, and tunes the chat starters.
 */
const KEY = 'helpytools:role';

export function initRoles(): void {
  const root = document.querySelector<HTMLElement>('[data-roles]');
  if (!root) return;
  const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-role]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-role-panel]'));
  let asks: Record<string, string[]> = {};
  try { asks = JSON.parse(root.dataset.asks || '{}'); } catch { /* keep none */ }
  const starters = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-chat-prompt]'));
  const original = starters.map((b) => b.dataset.chatPrompt || '');

  const show = (id: string | null) => {
    cards.forEach((c) => c.classList.toggle('is-picked', c.dataset.role === id));
    panels.forEach((p) => { p.hidden = p.dataset.rolePanel !== id; });
    root.classList.toggle('has-role', !!id);
    starters.forEach((b, i) => {
      const text = (id && asks[id]?.[i]) || original[i];
      b.dataset.chatPrompt = text;
      const label = b.lastChild;
      if (label && label.nodeType === Node.TEXT_NODE) label.textContent = text;
    });
  };
  root.querySelectorAll('[data-role-clear]').forEach((b) => b.addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
    show(null);
    cards[0]?.focus();
  }));
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (saved && cards.some((c) => c.dataset.role === saved)) show(saved);
}
