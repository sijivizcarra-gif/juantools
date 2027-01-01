import { useEffect, useRef, useState } from 'react';
import { parseTime } from '../lib/parseTime';
import { clock } from '../lib/schedule';

export default function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [h = 0, m = 0] = value.split(':').map(Number);
  const [text, setText] = useState(() => (value ? (h % 12 || 12) + ':' + String(m).padStart(2, '0') : ''));
  const [pm, setPm] = useState<boolean | undefined>(() => (value ? h >= 12 : undefined));
  const input = useRef<HTMLInputElement>(null);
  const now = parseTime(text, pm);
  useEffect(() => input.current?.setCustomValidity(now ? '' : 'Type a time, for example 730.'), [now]);
  const set = (t: string, half: boolean | undefined) => { setText(t); setPm(half); onChange(parseTime(t, half)); };
  return (
    <div className="sch-time">
      <label>{label}<input ref={input} inputMode="numeric" maxLength={5} placeholder="730" required value={text} onChange={e => set(e.target.value, pm)} /></label>
      {['AM', 'PM'].map((half, i) => <button type="button" key={half} aria-pressed={now !== '' && (Number(now.slice(0, 2)) >= 12) === (i === 1)} onClick={() => set(text, i === 1)}>{half}</button>)}
      <small aria-live="polite">{now ? clock(now) : text ? 'Check the time' : 'Example: 730 or 1015'}</small>
    </div>
  );
}
