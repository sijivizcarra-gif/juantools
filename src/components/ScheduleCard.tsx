import { useEffect, useState } from 'react';
import Card from './Card';
import { clock, load, nextClass, type Class } from '../lib/schedule';

/** Susunod na mga klase, sa ilalim ng Deadlines. */
export default function ScheduleCard() {
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(n => n + 1), 60_000); return () => clearInterval(id); }, []);
  const now = new Date();
  const list = load<Class>('juantools-classes').flatMap(c => {
    const next = nextClass([c], now);
    return next ? [next] : [];
  }).sort((a, b) => +a.when - +b.when).slice(0, 3);
  const day = (d: Date) => d <= now ? 'Now' : d.toDateString() === now.toDateString() ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
  return (
    <Card>
      <h2>Class schedule</h2>
      {!list.length && <p className="muted">No classes yet.</p>}
      {list.map(c => (
        <div className="item" key={c.id}>
          <span style={{ flex: 1, minWidth: 0 }}>{c.subject}<small className="dl-when">{clock(c.start)} – {clock(c.end)}{c.room && ` · ${c.room}`}</small></span>
          <b>{day(c.when)}</b>
        </div>
      ))}
      <a className="cta" href="#schedule">{list.length ? 'Open schedule' : 'Add class schedule'}</a>
    </Card>
  );
}
