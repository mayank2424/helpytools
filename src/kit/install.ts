/**
 * "Install app": Chrome, Edge and Android hand us an install prompt, which the button opens. Safari has no
 * prompt, so there the button shows the two steps to add HelpyTools to the Home Screen or the Dock.
 * Hidden when already running as an installed app, and on browsers that cannot install web apps.
 */
interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const installed = () => window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function safariSteps(): string[] | null {
  const ua = navigator.userAgent;
  const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/.test(ua);
  if (ios) return ['Tap the Share button in the browser bar.', 'Choose Add to Home Screen, then Add.'];
  if (safari && /Macintosh/.test(ua)) return ['In the menu bar, open File.', 'Choose Add to Dock, then Add.'];
  return null;
}

export function setupInstall(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-install]'));
  if (!buttons.length || installed()) return;
  let deferred: InstallPrompt | null = null;
  const show = (on: boolean) => buttons.forEach((b) => { b.hidden = !on; });
  const steps = safariSteps();
  if (steps) show(true);

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPrompt; show(true); });
  window.addEventListener('appinstalled', () => { deferred = null; show(false); });

  buttons.forEach((b) => b.addEventListener('click', async () => {
    (b.closest('dialog') as HTMLDialogElement | null)?.close();
    if (deferred) {
      const d = deferred;
      deferred = null;
      await d.prompt();
      const { outcome } = await d.userChoice;
      if (outcome === 'accepted') show(false);
      return;
    }
    const dlg = document.getElementById('install-help') as HTMLDialogElement | null;
    const list = dlg?.querySelector('[data-install-steps]');
    if (!dlg || !list) return;
    list.replaceChildren(...(steps || ['Open your browser menu.', 'Choose Install HelpyTools, or Add to Home Screen.']).map((t) => {
      const li = document.createElement('li'); li.textContent = t; return li;
    }));
    dlg.showModal();
  }));
}
