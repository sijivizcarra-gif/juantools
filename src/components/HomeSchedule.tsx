import { useEffect, useState } from 'react';
import Card from './Card';
import { clock, DAYS, examAt, load, until, type Class, type Exam } from '../lib/schedule';

/** Cards on Home for what was added with "Show on Home" in Schedule. */
export default function HomeSchedule() {
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(t => t + 1), 60_000); return () => clearInterval(id); }, []);
  const shown = (key: string) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } };
  const showClasses = shown('juantools-home-classes'), showExams = shown('juantools-home-exams');
  if (!showClasses && !showExams) return null;

  const now = new Date();
  const classes = load<Class>('juantools-classes');
  // Today's classes that have not ended; when there are none, the next day that has a class.
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  let day = 0, items: Class[] = [];
  for (let i = 0; i <= 7 && !items.length; i++) {
    day = (now.getDay() + i) % 7;
    items = classes.filter(x => x.day === day && (i > 0 || x.end > hhmm)).sort((a, b) => a.start.localeCompare(b.start));
  }
  const exams = load<Exam>('juantools-exams').filter(x => examAt(x) > now).sort((a, b) => +examAt(a) - +examAt(b)).slice(0, 2);
  const open = (toExams: boolean) => { if (toExams) sessionStorage.setItem('juantools-goto-exams', '1'); location.hash = 'schedule'; };

  return <div className="home-sched wide">
    {showClasses && <Card>
      <div className="dl-head"><h2>Classes</h2><span className="hs-when">{!items.length ? '' : day === now.getDay() ? 'Today' : DAYS[day - 1]}</span></div>
      {!items.length && <button type="button" onClick={() => open(false)}>No classes yet. Add one</button>}
      {items.map(x => <button type="button" className="hs-row" key={x.id} onClick={() => open(false)}>
        <b>{clock(x.start)}</b><span>{x.subject}<small>Until {clock(x.end)}{x.room && `, ${x.room}`}</small></span>
      </button>)}
    </Card>}
    {showExams && <Card>
      <div className="dl-head"><h2>Exams</h2></div>
      {!exams.length && <button type="button" onClick={() => open(true)}>No upcoming exams. Add one</button>}
      {exams.map(x => <button type="button" className="hs-row" key={x.id} onClick={() => open(true)}>
        <b>{until(+examAt(x) - +now)}</b><span>{x.subject}<small>{x.type}, {examAt(x).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, {clock(x.time)}</small></span>
      </button>)}
    </Card>}
  </div>;
}
