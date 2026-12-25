import { useEffect, useState } from 'react';
import Card from './Card';

const modes = [['Pomodoro', 25], ['Short', 5], ['Long', 15]] as const;

export default function TimerCard() {
  const [mode, setMode] = useState(0);
  const [left, setLeft] = useState(25 * 60);
  const [end, setEnd] = useState(0);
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
      <div className="row center">{modes.map(([n, m], i) => <button key={n} className={i === mode ? 'main' : ''} onClick={() => pick(i)}>{n} {m}m</button>)}</div>
      <div className="ring" style={{ background: `conic-gradient(#ff8fab ${(left / total) * 100}%, var(--soft) 0)` }}><div><b>{clock}</b></div></div>
      <p className="muted" role="status">{!left ? 'Done! Take a break.' : end ? 'Stay focused.' : 'Ready?'}</p>
      <div className="row center">
        <button className="main" onClick={() => setEnd(end ? 0 : Date.now() + (left || total) * 1000)}>{end ? 'Pause' : 'Start'}</button>
        <button onClick={() => pick(mode)}>Reset</button>
      </div>
    </Card>
  );
}
