import { useState } from 'react';
import { clock, modes, timer, useTimer } from '../lib/timer';

export default function FloatingTimer({ hidden }: { hidden: boolean }) {
  const t = useTimer();
  const [open, setOpen] = useState(false);
  return (
    <>
      {t.notice && <div className="ft-notice" role="alert"><span>⏰ {t.notice}</span><button type="button" onClick={timer.dismiss}>OK</button></div>}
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
          {open ? '✕' : t.end ? clock(t.left) : '⏱'}
        </button>
      </div>}
    </>
  );
}
