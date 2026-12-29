type InstallEvent = Event & { prompt: () => Promise<void> };
let saved: InstallEvent | null = null;
const changed = () => dispatchEvent(new Event('juantools-install'));

addEventListener('beforeinstallprompt', e => { e.preventDefault(); saved = e as InstallEvent; changed(); });
addEventListener('appinstalled', () => { saved = null; changed(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

export const canInstall = () => saved !== null;
export async function install() {
  const e = saved;
  saved = null;
  await e?.prompt();
  changed();
}
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
