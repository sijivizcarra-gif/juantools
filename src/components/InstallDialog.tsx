import { useEffect, useRef, useState } from 'react';
import { canInstall, install } from '../lib/pwa';

const SEEN = 'juantools-install-seen';
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Lumalabas sa gitna pagbukas ng web, isang beses bawat session, hangga't hindi pa naka-install. */
export default function InstallDialog({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [can, setCan] = useState(canInstall);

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
    else if (!ref.current?.open) ref.current?.showModal();
  }, [ready]);

  const closed = () => {
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* walang storage */ }
    onDone();
  };
  return (
    <dialog ref={ref} className="perm install" aria-labelledby="install-title" onClose={closed}>
      <img src="/icon-192.png" alt="" width={84} height={84} />
      <h2 id="install-title">Install JuanTools</h2>
      <p>Open it from your home screen like a real app, full screen.</p>
      {can
        ? <button type="button" className="main" onClick={() => void install().then(() => ref.current?.close())}>📲 Install app</button>
        : <p>Open your browser menu (<b>⋮</b> or Share), then tap <b>Add to Home screen</b> or <b>Install app</b>.</p>}
      <button type="button" onClick={() => ref.current?.close()}>Not now</button>
    </dialog>
  );
}
