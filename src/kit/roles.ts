/** Home page profession picker: shows that role's tools, remembers the pick on this device, and tunes the chat starters. */
const KEY = 'helpytools:role';

export function initRoles(): void {
  const root = document.querySelector<HTMLElement>('[data-roles]');
  if (!root) return;
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-role]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-role-panel]'));
  let asks: Record<string, string[]> = {};
  try { asks = JSON.parse(root.dataset.asks || '{}'); } catch { /* keep none */ }
  const starters = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-chat-prompt]'));
  const original = starters.map((b) => b.dataset.chatPrompt || '');

  const set = (id: string | null, save = true) => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.role === id)));
    panels.forEach((p) => { p.hidden = p.dataset.rolePanel !== id; });
    root.classList.toggle('has-role', !!id);
    starters.forEach((b, i) => {
      const text = (id && asks[id]?.[i]) || original[i];
      b.dataset.chatPrompt = text;
      const label = b.lastChild;
      if (label && label.nodeType === Node.TEXT_NODE) label.textContent = text;
    });
    if (!save) return;
    try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  };
  buttons.forEach((b) => b.addEventListener('click', () => set(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.role || null)));
  root.querySelectorAll('[data-role-clear]').forEach((b) => b.addEventListener('click', () => { set(null); buttons[0]?.focus(); }));
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (saved && buttons.some((b) => b.dataset.role === saved)) set(saved, false);
}
