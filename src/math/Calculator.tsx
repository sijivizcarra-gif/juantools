import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import { evaluate, type Angle } from './calc';

type Entry = { q: string; a: number };
const KEY = 'juantools-math-calc';
const keys = ['sin(', 'cos(', 'tan(', 'ln(', 'log(', 'asin(', 'acos(', 'atan(', '^', '√(', '(', ')', '!', '%', 'DEL', '7', '8', '9', '÷', 'AC', '4', '5', '6', '×', 'Ans', '1', '2', '3', '−', 'e', '0', '.', 'π', '+', '='];
const load = (): { angle: Angle; history: Entry[] } => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && Array.isArray(v.history)) return { angle: v.angle === 'RAD' ? 'RAD' : 'DEG', history: v.history };
  } catch { /* start empty */ }
  return { angle: 'DEG', history: [] };
};
let place = { x: 8, y: 9999 }; // starts at the bottom, clamped into view

export default function Calculator({ onClose }: { onClose: () => void }) {
  const [saved, setSaved] = useState(load);
  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [pos, setPos] = useState(place);
  const box = useRef<HTMLDivElement>(null), grab = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* history only */ } }, [saved]);
  // Always fully inside the drawing area, so it never covers the header or toolbar.
  const clamp = (x: number, y: number) => {
    const el = box.current!, area = el.parentElement!;
    place = { x: Math.max(0, Math.min(x, area.clientWidth - el.offsetWidth)), y: Math.max(0, Math.min(y, area.clientHeight - el.offsetHeight)) };
    setPos(place);
  };
  useEffect(() => {
    const watch = new ResizeObserver(() => clamp(place.x, place.y));
    watch.observe(box.current!.parentElement!); watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const press = (key: string) => {
    setError('');
    if (key === 'AC') { setText(''); setResult(''); return; }
    if (key === 'DEL') { setText(t => t.replace(/(a?(sin|cos|tan)\(|log\(|ln\(|√\(|Ans|.)$/, '')); return; }
    if (key !== '=') {
      // After "=", an operator continues from the answer and anything else starts over.
      setText(t => (result ? (/^[+−×÷^!%]$/.test(key) ? 'Ans' + key : key) : t + key));
      setResult('');
      return;
    }
    try {
      const a = evaluate(text, saved.angle, saved.history[0]?.a ?? 0);
      setResult(String(a));
      setSaved(s => ({ ...s, history: [{ q: text, a }, ...s.history].slice(0, 20) }));
    } catch (e) { setResult(''); setError(e instanceof Error ? e.message : 'Invalid input.'); }
  };
  const move = (e: RPointer) => { if (grab.current) clamp(e.clientX - grab.current.x, e.clientY - grab.current.y); };

  return (
    <div className="mw-calc" ref={box} style={{ left: pos.x, top: pos.y }} role="dialog" aria-label="Scientific calculator">
      <div className="mw-calc-bar" onPointerDown={e => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
      }} onPointerMove={move} onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }}>
        <b>Calculator</b>
        <button type="button" onClick={() => setSaved(s => ({ ...s, angle: s.angle === 'DEG' ? 'RAD' : 'DEG' }))} aria-label="Angle unit">{saved.angle}</button>
        <button type="button" aria-pressed={showHistory} onClick={() => setShowHistory(!showHistory)}>History</button>
        <button type="button" aria-label="Close calculator" onClick={onClose}>×</button>
      </div>
      <input aria-label="Expression" inputMode="none" value={text} placeholder="0" onChange={e => { setText(e.target.value); setResult(''); setError(''); }} onKeyDown={e => { if (e.key === 'Enter') press('='); }} />
      <output className={error ? 'bad' : ''} aria-live="polite">{error || (result && '= ' + result)}</output>
      {showHistory ? <div className="mw-calc-history">
        {saved.history.map((h, k) => <button type="button" key={k} onClick={() => { setText(h.q); setResult(''); setShowHistory(false); }}>{h.q} = {h.a}</button>)}
        {!saved.history.length && <p>No history yet.</p>}
        {saved.history.length > 0 && <button type="button" onClick={() => setSaved(s => ({ ...s, history: [] }))}>Clear history</button>}
      </div> : <div className="mw-calc-keys">
        {keys.map(k => <button type="button" key={k} className={k === '=' ? 'eq' : ''} onClick={() => press(k)}>{k.length > 1 && k.endsWith('(') ? k.slice(0, -1) : k}</button>)}
      </div>}
    </div>
  );
}
