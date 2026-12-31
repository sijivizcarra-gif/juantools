import { useEffect, useState } from 'react';
import Card from '../components/Card';
import { getNotifyEnabled } from '../lib/deadlines';
import { syncPush } from '../lib/push';
import { askDelete } from '../lib/confirm';
import { clock, DAYS, examAt, load, overlap, until, type Class, type Exam } from '../lib/schedule';
import { ensureSubject, newSubject, type Subject } from '../lib/subjects';

const TIMES = Array.from({ length: 65 }, (_, i) => `${String(6 + Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
const save = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* puno */ } };
const newId = () => newSubject('x', '').id;

export default function Schedule() {
  const [tab, setTab] = useState<'Classes' | 'Exams'>(() => sessionStorage.getItem('juantools-goto-exams') ? 'Exams' : 'Classes');
  useEffect(() => sessionStorage.removeItem('juantools-goto-exams'), []);
  const [classes, setClasses] = useState(() => load<Class>('juantools-classes'));
  const [exams, setExams] = useState(() => load<Exam>('juantools-exams'));
  const [day, setDay] = useState(() => Math.min(Math.max(new Date().getDay(), 1), 6));
  const [c, setC] = useState<Class>();
  const [e, setE] = useState<Exam>();
  useEffect(() => save('juantools-classes', classes), [classes]);
  useEffect(() => save('juantools-exams', exams), [exams]);
  // Palitan ang mga naka-schedule na paalala kapag may binago o binura.
  useEffect(() => { void syncPush(load('juantools-deadlines'), getNotifyEnabled()); }, [classes, exams]);
  const subjects = load<Subject>('juantools-subjects');
  const clash = c && overlap(classes, c);
  const sorted = [...exams].sort((a, b) => +examAt(a) - +examAt(b)), now = new Date();

  const field = (label: string, value: string, set: (v: string) => void, extra: object = {}) =>
    <label>{label}<input value={value} onChange={ev => set(ev.target.value)} maxLength={60} {...extra} /></label>;
  const time = (label: string, value: string, set: (v: string) => void) =>
    <label>{label}<select value={value} onChange={ev => set(ev.target.value)}>{TIMES.map(t => <option key={t} value={t}>{clock(t)}</option>)}</select></label>;
  const list = <datalist id="sch-subjects">{subjects.map(s => <option key={s.id} value={s.name} />)}</datalist>;
  const row = (id: string, title: string, sub: string, edit: () => void, remove: () => void) =>
    <div className="sch-row" key={id}><span><b>{title}</b><small>{sub}</small></span><button type="button" onClick={edit}>Edit</button><button type="button" aria-label={'Delete ' + title} onClick={async () => { if (await askDelete('Delete this item?', title)) remove(); }}>✕</button></div>;

  if (c) return (
    <Card><form className="sch-form" onSubmit={ev => { ev.preventDefault(); if (c.end <= c.start || !c.subject.trim()) return; ensureSubject(c.subject); setClasses([...classes.filter(x => x.id !== c.id), c]); setDay(c.day); setC(undefined); }}>
      <h2>{classes.some(x => x.id === c.id) ? 'Edit class' : 'Add class'}</h2>{list}
      {field('Subject', c.subject, v => setC({ ...c, subject: v }), { list: 'sch-subjects', required: true })}
      <label>Day<select value={c.day} onChange={ev => setC({ ...c, day: Number(ev.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label>
      {time('Start', c.start, v => setC({ ...c, start: v }))}{time('End', c.end, v => setC({ ...c, end: v }))}
      {field('Room', c.room, v => setC({ ...c, room: v }))}
      {c.end <= c.start ? <p className="sch-warn">End time must be after the start time.</p> : clash && <p className="sch-warn">Overlaps with {clash.subject}, {clock(clash.start)} to {clock(clash.end)}. You can still save.</p>}
      <button type="submit" className="sch-main">Save class</button><button type="button" onClick={() => setC(undefined)}>Cancel</button>
    </form></Card>
  );
  if (e) return (
    <Card><form className="sch-form" onSubmit={ev => { ev.preventDefault(); if (!e.subject.trim() || !e.date) return; ensureSubject(e.subject); setExams([...exams.filter(x => x.id !== e.id), e]); setE(undefined); }}>
      <h2>{exams.some(x => x.id === e.id) ? 'Edit exam' : 'Add exam'}</h2>{list}
      {field('Subject', e.subject, v => setE({ ...e, subject: v }), { list: 'sch-subjects', required: true })}
      {field('Type', e.type, v => setE({ ...e, type: v }), { list: 'sch-types', required: true })}
      <datalist id="sch-types">{['Prelim', 'Midterm', 'Semi-final', 'Finals', 'Quiz'].map(t => <option key={t} value={t} />)}</datalist>
      {field('Date', e.date, v => setE({ ...e, date: v }), { type: 'date', required: true })}
      {time('Time', e.time, v => setE({ ...e, time: v }))}
      {field('Room', e.room, v => setE({ ...e, room: v }))}
      {field('Notes (optional)', e.notes, v => setE({ ...e, notes: v }), { maxLength: 200 })}
      <button type="submit" className="sch-main">Save exam</button><button type="button" onClick={() => setE(undefined)}>Cancel</button>
    </form></Card>
  );
  const examRow = (x: Exam) => row(x.id, x.subject, `${x.type}, ${examAt(x).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${clock(x.time)}${x.room && `, ${x.room}`}${examAt(x) > now ? `, ${until(+examAt(x) - +now)} left` : ''}${x.notes && `. ${x.notes}`}`, () => setE(x), () => setExams(exams.filter(y => y.id !== x.id)));
  const shown = classes.filter(x => x.day === day).sort((a, b) => a.start.localeCompare(b.start));
  const done = sorted.filter(x => examAt(x) <= now);
  return (
    <Card>
      <div className="sch-seg">{(['Classes', 'Exams'] as const).map(t => <button type="button" key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === 'Classes' ? <>
        <div className="sch-seg">{DAYS.map((d, i) => <button type="button" key={d} aria-pressed={day === i + 1} onClick={() => setDay(i + 1)}>{d}</button>)}</div>
        {shown.map(x => row(x.id, x.subject, `${clock(x.start)} to ${clock(x.end)}${x.room && `, ${x.room}`}`, () => setC(x), () => setClasses(classes.filter(y => y.id !== x.id))))}
        {!shown.length && <p>No classes on this day.</p>}
        <p className="muted">Reminders follow the Reminders switch on Home.</p>
        <button type="button" className="sch-main" onClick={() => setC({ id: newId(), subject: '', day, start: '08:00', end: '09:00', room: '' })}>Add class</button>
      </> : <>
        {sorted.filter(x => examAt(x) > now).map(examRow)}
        {!sorted.some(x => examAt(x) > now) && <p>No upcoming exams.</p>}
        {done.length > 0 && <><h3>Done</h3>{done.map(examRow)}</>}
        <button type="button" className="sch-main" onClick={() => setE({ id: newId(), subject: '', type: 'Midterm', date: '', time: '08:00', room: '', notes: '' })}>Add exam</button>
      </>}
    </Card>
  );
}
