import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import LimitJuan from './LimitJuan';
import '../styles/limit.css';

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
    <div className="lp" role="dialog" aria-modal="true" aria-labelledby="limit-title" aria-describedby="limit-text">
      <button type="button" className="lp-close" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
      <main className="lp-body">
        <div className="lp-art"><LimitJuan /></div>
        <div className="lp-copy">
          <h1 id="limit-title">You’ve reached today’s free limit</h1>
          <p id="limit-text">Juan needs a rest. Log in to keep generating, or come back tomorrow for more free tries.</p>
          <button type="button" className="lp-go" ref={main} onClick={() => { setOpen(false); dispatchEvent(new Event('juantools-login')); }}>Log in to continue</button>
          <button type="button" className="lp-later" onClick={() => setOpen(false)}>Maybe tomorrow</button>
          <p className="lp-note">All other tools are still free to use.</p>
        </div>
      </main>
    </div>, document.body);
}
