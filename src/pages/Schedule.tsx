import { useContext, useEffect, useState } from 'react';
import { NameContext, firstName } from '../lib/greeting';
import '../styles/schedule.css';
import Card from '../components/Card';
import ScheduleImport from '../components/ScheduleImport';
import type { Found } from '../lib/schedParse';
import { isNotifySupported } from '../lib/deadlines';
import { useReminders } from '../lib/useReminders';
import '../styles/home.css';
import { syncPush } from '../lib/push';
import { askDelete } from '../lib/confirm';
import { clock, classDays, dayName, WEEK, examAt, load, overlap, until, type Class, type Exam } from '../lib/schedule';
import { ensureSubject, newSubject, type Subject } from '../lib/subjects';

const TIMES = Array.from({ length: 65 }, (_, i) => `${String(6 + Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
const save = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* puno */ } };
const newId = () => newSubject('x', '').id;

export default function Schedule() {
  const name = useContext(NameContext);
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(t => t + 1), 60_000); return () => clearInterval(id); }, []);
  // Galing sa Exams tile: dumiretso sa exams.
  useEffect(() => {
    if (sessionStorage.getItem('juantools-goto-exams')) document.getElementById('sch-exams')?.scrollIntoView();
    sessionStorage.removeItem('juantools-goto-exams');
  }, []);
  const [classes, setClasses] = useState(() => load<Class>('juantools-classes'));
  const [exams, setExams] = useState(() => load<Exam>('juantools-exams'));
  const [c, setC] = useState<Class>();
  const [e, setE] = useState<Exam>();
  useEffect(() => save('juantools-classes', classes), [classes]);
  useEffect(() => save('juantools-exams', exams), [exams]);
  const [days, setDays] = useState(() => classDays());
  const [deadlines] = useState(() => load<never>('juantools-deadlines'));
  const reminders = useReminders(deadlines);
  // Palitan ang mga naka-schedule na paalala kapag may binago o binura.
  useEffect(() => { void syncPush(deadlines, reminders.on); }, [classes, exams, days, reminders.on]);
  const [menu, setMenu] = useState('');
  const [picking, setPicking] = useState(false);
  const [importing, setImporting] = useState(false);
  // Dagdag lang: walang binubura, at nilalaktawan ang dati nang nandoon.
  const addImported = (rows: Found[]) => {
    const nextC = [...classes], nextE = [...exams];
    for (const r of rows) {
      const subject = r.subject.trim();
      ensureSubject(subject);
      if (r.kind === 'class') {
        if (!nextC.some(x => x.day === r.day && x.start === r.start && x.subject.toLowerCase() === subject.toLowerCase())) nextC.push({ id: newId(), subject, day: r.day, start: r.start, end: r.end, room: r.room });
      } else if (!nextE.some(x => x.date === r.date && x.time === r.start && x.subject.toLowerCase() === subject.toLowerCase())) nextE.push({ id: newId(), subject, type: r.type || 'Exam', date: r.date, time: r.start, room: r.room, notes: '' });
    }
    // Ipakita ang araw na may bagong klase.
    const nextDays = WEEK.filter(d => days.includes(d) || rows.some(r => r.kind === 'class' && r.day === d));
    save('juantools-class-days', nextDays); setDays(nextDays);
    setClasses(nextC); setExams(nextE); setImporting(false);
  };
  const toggleDay = (d: number) => {
    const next = WEEK.filter(x => (x === d ? !days.includes(d) : days.includes(x)));
    if (!next.length) return;
    // Saved right away, so the reminder sync below already sees it.
    save('juantools-class-days', next); setDays(next);
  };
  const [onHome, setOnHome] = useState(() => ({ classes: localStorage.getItem('juantools-home-classes') === '1', exams: localStorage.getItem('juantools-home-exams') === '1' }));
  const toggleHome = (kind: 'classes' | 'exams') => { save(`juantools-home-${kind}`, onHome[kind] ? 0 : 1); setOnHome({ ...onHome, [kind]: !onHome[kind] }); setMenu(''); };
  const subjects = load<Subject>('juantools-subjects');
  const clash = c && overlap(classes, c);
  const sorted = [...exams].sort((a, b) => +examAt(a) - +examAt(b)), now = new Date();

  const field = (label: string, value: string, set: (v: string) => void, extra: object = {}) =>
    <label>{label}<input value={value} onChange={ev => set(ev.target.value)} maxLength={60} {...extra} /></label>;
  const time = (label: string, value: string, set: (v: string) => void) =>
    <label>{label}<select value={value} onChange={ev => set(ev.target.value)}>{TIMES.map(t => <option key={t} value={t}>{clock(t)}</option>)}</select></label>;
  const list = <datalist id="sch-subjects">{subjects.map(s => <option key={s.id} value={s.name} />)}</datalist>;

  // Magsimula sa itaas ang form, hindi sa gitna.
  const editing = !!c || !!e;
  useEffect(() => { if (editing) scrollTo(0, 0); }, [editing]);
  if (importing) return <ScheduleImport onSave={addImported} onClose={() => setImporting(false)} />;
  if (c) return (
    <Card className="sch-edit"><form className="sch-form" onSubmit={ev => { ev.preventDefault(); if (c.end <= c.start || !c.subject.trim()) return; ensureSubject(c.subject); setClasses([...classes.filter(x => x.id !== c.id), c]); setC(undefined); }}>
      <h2>{classes.some(x => x.id === c.id) ? 'Edit class' : 'Add class'}</h2>{list}
      {field('Subject', c.subject, v => setC({ ...c, subject: v }), { list: 'sch-subjects', required: true })}
      <label>Day<select value={c.day} onChange={ev => setC({ ...c, day: Number(ev.target.value) })}>{WEEK.filter(d => days.includes(d) || d === c.day).map(d => <option key={d} value={d}>{dayName(d)}</option>)}</select></label>
      {time('Start', c.start, v => setC({ ...c, start: v }))}{time('End', c.end, v => setC({ ...c, end: v }))}
      {field('Room', c.room, v => setC({ ...c, room: v }))}
      {c.end <= c.start ? <p className="sch-warn">End time must be after the start time.</p> : clash && <p className="sch-warn">Overlaps with {clash.subject}, {clock(clash.start)} to {clock(clash.end)}. You can still save.</p>}
      <button type="submit" className="sch-main">Save class</button>
      {classes.some(x => x.id === c.id) && <button type="button" className="sch-del" onClick={async () => { if (await askDelete('Delete this class?', c.subject)) { setClasses(classes.filter(x => x.id !== c.id)); setC(undefined); } }}>Delete class</button>}<button type="button" onClick={() => setC(undefined)}>Cancel</button>
    </form></Card>
  );
  if (e) return (
    <Card className="sch-edit"><form className="sch-form" onSubmit={ev => { ev.preventDefault(); if (!e.subject.trim() || !e.date) return; ensureSubject(e.subject); setExams([...exams.filter(x => x.id !== e.id), e]); setE(undefined); }}>
      <h2>{exams.some(x => x.id === e.id) ? 'Edit exam' : 'Add exam'}</h2>{list}
      {field('Subject', e.subject, v => setE({ ...e, subject: v }), { list: 'sch-subjects', required: true })}
      {field('Type', e.type, v => setE({ ...e, type: v }), { list: 'sch-types', required: true })}
      <datalist id="sch-types">{['Prelim', 'Midterm', 'Semi-final', 'Finals', 'Quiz'].map(t => <option key={t} value={t} />)}</datalist>
      {field('Date', e.date, v => setE({ ...e, date: v }), { type: 'date', required: true })}
      {time('Time', e.time, v => setE({ ...e, time: v }))}
      {field('Room', e.room, v => setE({ ...e, room: v }))}
      {field('Notes (optional)', e.notes, v => setE({ ...e, notes: v }), { maxLength: 200 })}
      <button type="submit" className="sch-main">Save exam</button>
      {exams.some(x => x.id === e.id) && <button type="button" className="sch-del" onClick={async () => { if (await askDelete('Delete this exam?', e.subject)) { setExams(exams.filter(x => x.id !== e.id)); setE(undefined); } }}>Delete exam</button>}<button type="button" onClick={() => setE(undefined)}>Cancel</button>
    </form></Card>
  );
  const today = now.getDay(); // 0 = Sunday
  // Today first, then the days that follow.
  const order = [...days].sort((a, b) => ((a - today + 7) % 7) - ((b - today + 7) % 7));
  const upcoming = sorted.filter(x => examAt(x) > now), done = sorted.filter(x => examAt(x) <= now);
  const tones = ['var(--block-mint)', 'var(--block-lime)', 'var(--block-lilac)', 'var(--block-cream)', 'var(--block-coral)', 'var(--block-pink)', 'var(--block-navy)'];
  const examRow = (x: Exam, i: number) => (
    <button type="button" className="sch-exam" key={x.id} onClick={() => setE(x)}>
      <span className="sch-date" style={{ background: tones[i % 6] }}>{examAt(x).toLocaleDateString('en-US', { month: 'short' })}<b>{examAt(x).getDate()}</b></span>
      <span className="sch-info"><b>{x.subject}</b><small>{x.type}, {clock(x.time)}{x.room && `, ${x.room}`}</small>{x.notes && <small>{x.notes}</small>}</span>
      <span className="sch-left">{examAt(x) > now ? until(+examAt(x) - +now) : 'Done'}</span>
    </button>
  );
  const hidden = WEEK.filter(d => !days.includes(d) && classes.some(x => x.day === d));
  const head = (kind: 'classes' | 'exams', title: string, add: string, onAdd: () => void) => (
    <div className="dl-head sch-head" id={kind === 'exams' ? 'sch-exams' : undefined}>
      <h3>{title}</h3>
      <div className="dl-actions">
        <button type="button" className="sch-more" aria-label={`${title} options`} aria-expanded={menu === kind} onClick={() => setMenu(menu === kind ? '' : kind)}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
        </button>
        {menu === kind && <>
          <div className="sch-shade" onClick={() => setMenu('')} />
          <div className="sch-menu">
            <button type="button" onClick={() => { setMenu(''); onAdd(); }}>{add}</button>
            <button type="button" onClick={() => { setMenu(''); setImporting(true); scrollTo(0, 0); }}>Import from file</button>
            {kind === 'classes' && <button type="button" onClick={() => { setMenu(''); setPicking(true); }}>Class days</button>}
            {isNotifySupported() && <button type="button" onClick={() => { setMenu(''); reminders.toggle(); }}>{reminders.on ? 'Turn reminders off' : 'Turn reminders on'}</button>}
            <button type="button" onClick={() => toggleHome(kind)}>{onHome[kind] ? 'Remove from Home' : 'Show on Home'}</button>
          </div>
        </>}
      </div>
    </div>
  );
  return (
    <div className="sch-page">
      <header><h2 className="sch-title">{name ? `${firstName(name)}’s` : 'My'} Schedule</h2></header>
      <div className="sch-col">
      {head('classes', 'Classes', 'Add class', () => setC({ id: newId(), subject: '', day: order[0]!, start: '08:00', end: '09:00', room: '' }))}
      {picking && <section className="card sch-days" aria-label="Class days">
        <h3>Class days</h3>
        <div>{WEEK.map(d => <button type="button" key={d} aria-pressed={days.includes(d)} onClick={() => toggleDay(d)}>{dayName(d)}</button>)}</div>
        {hidden.length > 0 && <p className="sch-warn" role="status">Classes on {hidden.map(dayName).join(', ')} are hidden, with no reminders. They are not deleted. Turn the day on to bring them back.</p>}
        <button type="button" className="sch-main" onClick={() => setPicking(false)}>Done</button>
      </section>}
      {reminders.message && <p className="muted" role="status">{reminders.message}</p>}
      {order.map((d, i) => {
        const items = classes.filter(x => x.day === d).sort((a, b) => a.start.localeCompare(b.start));
        return (
          <section key={d} className={`sch-day${i % 2 ? ' flip' : ''}${d === today ? ' is-today' : ''}`} aria-label={dayName(d)}>
            <div className="sch-tab" style={{ background: tones[(d + 6) % 7], color: d ? undefined : '#fff' }}>{dayName(d).toUpperCase()}{d === today && <small>Today</small>}</div>
            <div className="sch-list">
              {items.map(x => <button type="button" key={x.id} onClick={() => setC(x)}><i>{clock(x.start)}<br />{clock(x.end)}</i><b>{x.subject}</b>{x.room && <em>{x.room}</em>}</button>)}
              {!items.length && <p>No class</p>}
            </div>
          </section>
        );
      })}
      </div>
      <div className="sch-col">
      {head('exams', 'Exams', 'Add exam', () => setE({ id: newId(), subject: '', type: 'Midterm', date: '', time: '08:00', room: '', notes: '' }))}
      {upcoming.map(examRow)}
      {!upcoming.length && <p className="muted">No upcoming exams.</p>}
      {done.length > 0 && <><h3>Done</h3>{done.map(examRow)}</>}
      <p className="muted">Tap a class or exam to edit it.</p>
      </div>
    </div>
  );
}
