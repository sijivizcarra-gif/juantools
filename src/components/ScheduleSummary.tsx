import { useEffect, useState } from 'react';
import { clock, examAt, load, nextClass, until, type Class, type Exam } from '../lib/schedule';
import { dueCards } from '../lib/subjects';

const due = () => {
  try {
    const decks = Object.values(JSON.parse(localStorage.getItem('juantools-decks') ?? '{}')) as { cards?: { status: string; due: number }[] }[];
    return decks.reduce((n, d) => n + dueCards(d.cards).length, 0);
  } catch { return 0; }
};

export default function ScheduleSummary() {
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(n => n + 1), 60_000); return () => clearInterval(id); }, []);
  const now = new Date(), next = nextClass(load<Class>('juantools-classes'), now), cards = due();
  const exams = load<Exam>('juantools-exams').filter(e => examAt(e) > now).sort((a, b) => +examAt(a) - +examAt(b)).slice(0, 2);
  return (
    <>
      {next && <p><span>{next.subject}<small className="sch-sub">{next.when <= now ? 'Class now' : 'Next class'}, {clock(next.start)}{next.room && `, ${next.room}`}</small></span><b>{next.when <= now ? 'Now' : 'in ' + until(+next.when - +now)}</b></p>}
      {exams.map(e => <p key={e.id}><span>{e.subject}<small className="sch-sub">{e.type} exam</small></span><b>{until(+examAt(e) - +now)}</b></p>)}
      {cards > 0 && <p><span>Cards due today</span><b>{cards}</b></p>}
      <a className="more" href="#schedule">{next || exams.length ? 'See schedule →' : 'Add class and exam schedule →'}</a>
    </>
  );
}
