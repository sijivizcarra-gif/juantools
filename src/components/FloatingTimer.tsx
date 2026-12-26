import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import { clock, modes, timer, useTimer } from '../lib/timer';

// Draggable in the Math Workspace only, and never over its header or toolbar.
let place: { r: number; b: number } | null = null;

export default function FloatingTimer({ hidden }: { hidden: boolean }) {
  const t = useTimer();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; r: number; b: number; moved: boolean } | null>(null);
  const settle = () => {
    const el = box.current;
    if (!el) return;
    if (location.hash !== '#math' || !place) { el.style.right = el.style.bottom = ''; return; }
    const foot = parseFloat(document.documentElement.style.getPropertyValue('--mw-foot')) || 110;
    el.style.right = Math.max(4, Math.min(place.r, innerWidth - el.offsetWidth - 4)) + 'px';
    el.style.bottom = Math.max(foot + 4, Math.min(place.b, innerHeight - el.offsetHeight - 60)) + 'px';
  };
  useLayoutEffect(settle);
  useEffect(() => { addEventListener('resize', settle); return () => removeEventListener('resize', settle); }, []);
  const down = (e: RPointer) => {
    if (location.hash !== '#math') return;
    const r = box.current!.getBoundingClientRect();
    grab.current = { x: e.clientX, y: e.clientY, r: innerWidth - r.right, b: innerHeight - r.bottom, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drag = (e: RPointer) => {
    const g = grab.current;
    if (!g || !e.buttons) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) < 8) return;
    g.moved = true;
    place = { r: g.r - dx, b: g.b - dy };
    settle();
  };
  return (
    <>
      {t.notice && <div className="ft-notice" role="alert"><span>{t.notice}</span><button type="button" onClick={timer.dismiss}>OK</button></div>}
      {!hidden && <div ref={box} className="ft" onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
        {open && <section className="ft-panel" aria-label="Pomodoro timer">
          <b className="ft-time">{clock(t.left)}</b>
          <small>{modes[t.mode][0]}</small>
          <div className="ft-row">
            <button type="button" className="main" onClick={timer.toggle}>{t.end ? 'Pause' : 'Start'}</button>
            <button type="button" onClick={() => timer.pick(t.mode)}>Reset</button>
          </div>
          <a href="#focus" onClick={() => setOpen(false)}>Open Focus</a>
        </section>}
        <button type="button" className="ft-toggle" aria-expanded={open} aria-label={open ? 'Minimize timer' : 'Open timer'} onPointerDown={down} onPointerMove={drag} onClick={() => { const moved = grab.current?.moved; grab.current = null; if (!moved) setOpen(!open); }}>
          {open ? '✕' : t.end ? clock(t.left) : <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 9v4l2 2M9 2h6M12 5a8 8 0 100 16 8 8 0 000-16z" /></svg>}
        </button>
      </div>}
    </>
  );
}
