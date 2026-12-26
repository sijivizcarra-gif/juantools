import { useEffect, useState } from 'react';
import Card from './Card';

const modes = [['Pomodoro', 25], ['Long', 15], ['Short', 5]] as const;

const KEY = 'juantools-timer';
// end = oras ng pagtapos habang tumatakbo, 0 kapag nakahinto
const load = () => {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? '') as { mode: number; left: number; end: number };
    if (modes[t.mode] && Number.isFinite(t.left) && Number.isFinite(t.end))
      return t.end ? { ...t, left: Math.max(0, Math.round((t.end - Date.now()) / 1000)), end: t.end > Date.now() ? t.end : 0 } : t;
  } catch { /* walang naka-save */ }
  return { mode: 0, left: 25 * 60, end: 0 };
};

export default function TimerCard() {
  const [saved] = useState(load);
  const [mode, setMode] = useState(saved.mode);
  const [left, setLeft] = useState(saved.left);
  const [end, setEnd] = useState(saved.end);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ mode, left, end })); } catch { /* walang storage */ } }, [mode, left, end]);
  const total = modes[mode][1] * 60;
  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (!s) setEnd(0);
    }, 250);
    return () => clearInterval(id);
  }, [end]);
  const pick = (i: number) => { setMode(i); setEnd(0); setLeft(modes[i][1] * 60); };
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  return (
    <Card title="Pomodoro Timer">
      <div className="timer-modes">{modes.map(([n, m], i) => <button type="button" aria-pressed={i === mode} key={n} className={i === mode ? 'main' : ''} onClick={() => pick(i)}><span>{n}</span><small>{m} min</small></button>)}</div>
      <div className="ring" data-running={end > 0 || undefined} data-done={left === 0 || undefined} style={{ background: `conic-gradient(var(--brand) ${(left / total) * 100}%, var(--soft) 0)` }}><div><b>{clock}</b></div></div>
      <p className="muted" role="status">{!left ? 'Done! Take a break.' : end ? 'Stay focused.' : left < total ? 'Paused' : 'Ready?'}</p>
      <div className="row center">
        <button type="button" className="main" onClick={() => setEnd(end ? 0 : Date.now() + (left || total) * 1000)}>{end ? 'Pause' : 'Start'}</button>
        <button type="button" onClick={() => pick(mode)}>Reset</button>
      </div>
    </Card>
  );
}
