import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import LimitJuan from './LimitJuan';

/** Lumalabas kapag naubos ng guest ang libreng AI generate. Puwedeng isara. */
export default function LimitPage() {
  const [open, setOpen] = useState(false);
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const show = () => setOpen(true);
    addEventListener('juantools-limit', show);
    return () => removeEventListener('juantools-limit', show);
  }, []);
  useEffect(() => {
    if (!open) return;
    main.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="limit-back" role="dialog" aria-modal="true" aria-labelledby="limit-title">
      <section className="card coffee limit-card">
        <LimitJuan />
        <h2 id="limit-title">Ubos na ang limit mo ngayong araw</h2>
        <p>Pagod na si Juan sa mga free generate mo. Log in para unlimited, o balik ka na lang bukas.</p>
        <button type="button" className="main" ref={main} onClick={() => { setOpen(false); dispatchEvent(new Event('juantools-login')); }}>Log in</button>
        <button type="button" onClick={() => setOpen(false)}>Not now, balik ako bukas</button>
        <p>Libre pa rin ang ibang tools.</p>
      </section>
    </div>, document.body);
}
