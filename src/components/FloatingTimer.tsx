import { useState } from 'react';
import { clock, modes, timer, useTimer } from '../lib/timer';

export default function FloatingTimer({ hidden }: { hidden: boolean }) {
  const t = useTimer();
  const [open, setOpen] = useState(false);
  return (
    <>
      {t.notice && <div className="ft-notice" role="alert"><span>{t.notice}</span><button type="button" onClick={timer.dismiss}>OK</button></div>}
      {!hidden && <div className="ft" onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
        {open && <section className="ft-panel" aria-label="Pomodoro timer">
          <b className="ft-time">{clock(t.left)}</b>
          <small>{modes[t.mode][0]}</small>
          <div className="ft-row">
            <button type="button" className="main" onClick={timer.toggle}>{t.end ? 'Pause' : 'Start'}</button>
            <button type="button" onClick={() => timer.pick(t.mode)}>Reset</button>
          </div>
          <a href="#focus" onClick={() => setOpen(false)}>Open Focus</a>
        </section>}
        <button type="button" className="ft-toggle" aria-expanded={open} aria-label={open ? 'Minimize timer' : 'Open timer'} onClick={() => setOpen(!open)}>
          {open ? '✕' : t.end ? clock(t.left) : <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 9v4l2 2M9 2h6M12 5a8 8 0 100 16 8 8 0 000-16z" /></svg>}
        </button>
      </div>}
    </>
  );
}
