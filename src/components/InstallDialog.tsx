import { useEffect, useRef, useState } from 'react';
import { canInstall, install } from '../lib/pwa';

const SEEN = 'juantools-install-seen';
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Lumalabas sa gitna pagbukas ng web, isang beses bawat session, hangga't hindi pa naka-install. */
export default function InstallDialog({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [can, setCan] = useState(canInstall);
  const [help, setHelp] = useState(false); // kapag walang direktang install ang browser

  useEffect(() => {
    const update = () => setCan(canInstall());
    const finished = () => ref.current?.close();
    addEventListener('juantools-install', update);
    addEventListener('appinstalled', finished);
    update();
    return () => { removeEventListener('juantools-install', update); removeEventListener('appinstalled', finished); };
  }, []);
  useEffect(() => {
    if (!ready) return;
    let seen = false;
    try { seen = !!sessionStorage.getItem(SEEN); } catch { /* walang storage */ }
    if (seen || installed()) onDone();
    else if (!ref.current?.open) { ref.current?.showModal(); ref.current?.focus(); } // walang focus ring sa button pagbukas
  }, [ready]);

  const closed = () => {
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* walang storage */ }
    onDone();
  };
  return (
    <dialog ref={ref} tabIndex={-1} className="perm install" aria-labelledby="install-title" onClose={closed}>
      <header className="install-app">
        <img src="/icon-192.png" alt="" width={64} height={64} />
        <span><h2 id="install-title">Install JuanTools</h2><small>Add to your home screen</small></span>
      </header>
      {help && <p role="status">{/iphone|ipad|ipod/i.test(navigator.userAgent) ? <>Tap the <b>Share</b> button, then select <b>Add to Home Screen</b>.</> : <>Open your browser menu, then select <b>Add to Home screen</b> or <b>Install app</b>.</>}</p>}
      <div className="install-actions">
        <button type="button" onClick={() => ref.current?.close()}>Not now</button>
        <button type="button" className="main" onClick={() => (can ? void install().then(() => ref.current?.close()) : setHelp(true))}>Install</button>
      </div>
    </dialog>
  );
}
