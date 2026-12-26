import Card from './Card';
import { clock, modes, timer, useTimer } from '../lib/timer';

export default function TimerCard() {
  const { mode, left, end } = useTimer();
  const total = modes[mode][1] * 60;
  return (
    <Card title="Pomodoro Timer">
      <div className="timer-modes">{modes.map(([n, m], i) => <button type="button" aria-pressed={i === mode} key={n} className={i === mode ? 'main' : ''} onClick={() => timer.pick(i)}><span>{n}</span><small>{m} min</small></button>)}</div>
      <div className="ring" data-running={end > 0 || undefined} data-done={left === 0 || undefined} style={{ background: `conic-gradient(var(--brand) ${(left / total) * 100}%, var(--soft) 0)` }}><div><b>{clock(left)}</b></div></div>
      <p className="muted" role="status">{!left ? 'Done! Take a break.' : end ? 'Stay focused.' : left < total ? 'Paused' : 'Ready?'}</p>
      <div className="row center">
        <button type="button" className="main" onClick={timer.toggle}>{end ? 'Pause' : 'Start'}</button>
        <button type="button" onClick={() => timer.pick(mode)}>Reset</button>
      </div>
    </Card>
  );
}
