import { useEffect, useState } from 'react';
import { clock, examAt, load, nextClass, until, type Class, type Exam } from '../lib/schedule';
import { countdown, dueAt, minutesLeft, type Deadline } from '../lib/deadlines';
import { dueCards } from '../lib/subjects';

const due = () => {
  try {
    const decks = Object.values(JSON.parse(localStorage.getItem('juantools-decks') ?? '{}')) as { cards?: { status: string; due: number }[] }[];
    return decks.reduce((n, d) => n + dueCards(d.cards).length, 0);
  } catch { return 0; }
};

export default function ScheduleSummary({ deadlines }: { deadlines: Deadline[] }) {
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(n => n + 1), 60_000); return () => clearInterval(id); }, []);
  const now = new Date(), next = nextClass(load<Class>('juantools-classes'), now), cards = due();
  const exams = load<Exam>('juantools-exams').filter(e => examAt(e) > now).sort((a, b) => +examAt(a) - +examAt(b)).slice(0, 2);
  // Iisang listahan: klase, exam, at deadline. Pinakamaliit na oras ang nasa itaas.
  const rows = [
    ...(next ? [{ key: 'class', left: +next.when - +now, name: next.subject, sub: `${next.when <= now ? 'Class now' : 'Next class'}, ${clock(next.start)}${next.room && `, ${next.room}`}`, value: next.when <= now ? 'Now' : 'in ' + until(+next.when - +now), late: false }] : []),
    ...exams.map(e => ({ key: 'exam' + e.id, left: +examAt(e) - +now, name: e.subject, sub: `${e.type} exam`, value: until(+examAt(e) - +now), late: false })),
    ...deadlines.map(x => ({ key: 'dl' + x.id, left: dueAt(x) - +now, name: x.name, sub: 'Deadline', value: countdown(x), late: minutesLeft(x) < 0 })),
  ].sort((a, b) => a.left - b.left);
  return (
    <>
      {rows.map(r => <p key={r.key}><span>{r.name}<small className="sch-sub">{r.sub}</small></span><b className={r.late ? 'late' : ''}>{r.value}</b></p>)}
      {cards > 0 && <p><span>Cards due today</span><b>{cards}</b></p>}
    </>
  );
}
