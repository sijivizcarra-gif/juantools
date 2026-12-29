import { useContext, useEffect, useState } from 'react';
import { NameContext, greeting } from '../lib/greeting';
import CalendarCard from '../components/CalendarCard';
import Card from '../components/Card';
import { askDelete } from '../lib/confirm';
import Mascot from '../components/Mascot';
import { GooeyText } from '../components/ui/gooey-text-morphing';
import { baon, peso } from '../data/baon';
import {
  countdown,
  deadlineDaysLeft as daysLeft,
  dueAt,
  dueLabel,
  minutesLeft,
  getNotifyEnabled,
  isNotifySupported,
  notifyDueDeadlines,
  setNotifyEnabled,
  type Deadline,
} from '../lib/deadlines';
import { syncPush } from '../lib/push';
import '../styles/home.css';
import '../styles/companion.css';

const KEY = 'juantools-deadlines';
const load = (): Deadline[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
};

function Deadlines({ list, setList, ask }: { list: Deadline[]; setList: (l: Deadline[]) => void; ask: number }) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [editing, setEditing] = useState(0);
  const [open, setOpen] = useState(false);
  const [notifyOn, setNotifyOn] = useState(getNotifyEnabled);
  const [notifyMsg, setNotifyMsg] = useState('');

  useEffect(() => { if (ask) setOpen(true); }, [ask]);
  useEffect(() => {
    if (notifyOn) notifyDueDeadlines(list);
  }, []);

  // Keeps the server's reminder times the same as this list.
  useEffect(() => { void syncPush(list, notifyOn); }, [list, notifyOn]);

  const save = (next: Deadline[]) => {
    setList(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* hindi ma-save */ }
  };
  const reset = () => { setName(''); setDate(''); setTime(''); setEditing(0); setOpen(false); };
  const submit = () => {
    if (!name.trim() || !date) return;
    const item = { id: editing || Date.now(), name: name.trim(), date, ...(time ? { time } : {}) };
    save([...list.filter(x => x.id !== item.id), item].sort((a, b) => dueAt(a) - dueAt(b)));
    reset();
  };

  useEffect(() => {
    const sync = () => {
      setNotifyOn(getNotifyEnabled());
      if (getNotifyEnabled()) { setNotifyMsg('Reminders enabled!'); notifyDueDeadlines(list, true); }
    };
    addEventListener('juantools-perms', sync);
    return () => removeEventListener('juantools-perms', sync);
  }, [list]);

  const toggleNotify = () => {
    setNotifyMsg('');
    if (notifyOn) {
      setNotifyEnabled(false);
      setNotifyOn(false);
      setNotifyMsg('Reminders paused.');
      return;
    }
    if (!isNotifySupported()) { setNotifyMsg('Notifications are not supported here.'); return; }
    // Hindi pa pinapayagan: sariling pop-up muna bago ang tanong ng browser.
    if (Notification.permission !== 'granted') { dispatchEvent(new Event('juantools-ask-perms')); return; }
    setNotifyEnabled(true);
    setNotifyOn(true);
    notifyDueDeadlines(list, true);
    setNotifyMsg('Reminders enabled!');
  };

  return (
    <Card>
      <div className="dl-head">
        <h2>Deadlines</h2>
        <div className="dl-actions">
          {isNotifySupported() && (
            <button type="button" className="dl-chip-btn" aria-pressed={notifyOn} onClick={toggleNotify}>
              {notifyOn ? 'Reminders on' : 'Reminders'}
            </button>
          )}
          <button type="button" className="icon-btn" aria-label={open ? 'Close' : 'Add deadline'} aria-expanded={open} style={{ fontSize: 22, background: 'transparent', border: 0 }} onClick={() => (open ? reset() : setOpen(true))}>{open ? '✕' : '+'}</button>
        </div>
      </div>
      {notifyMsg && <p className="muted" role="status" style={{ textAlign: 'left', fontSize: 12.5 }}>{notifyMsg}</p>}
      {list.length === 0 && !open && <button type="button" onClick={() => setOpen(true)}>No deadlines yet. Add one</button>}
      {list.map(x => {
        const m = minutesLeft(x), a = Math.abs(m);
        const [big, unit] = a >= 1440 ? [Math.floor(a / 1440), a >= 2880 ? 'days' : 'day'] : a >= 60 ? [Math.floor(a / 60), a >= 120 ? 'hrs' : 'hr'] : [a, 'min'];
        return (
          <div className="item" key={x.id} style={{ flexWrap: 'wrap' }}>
            <b className={'days' + (m < 0 ? ' overdue' : m < 2880 ? ' soon' : '')}>{big}<small>{m < 0 ? unit + ' late' : unit}</small></b>
            <span style={{ flex: 1, minWidth: 120 }}>{x.name}<small className="dl-when">{dueLabel(x)} · {countdown(x)}</small></span>
            <div className="dl-item-actions">
              <button type="button" className="dl-mini" onClick={() => { setEditing(x.id); setName(x.name); setDate(x.date); setTime(x.time ?? ''); setOpen(true); }}>Edit</button>
              <button type="button" className="icon-btn" aria-label={'Delete ' + x.name} onClick={async () => { if (!(await askDelete('Delete this deadline?', x.name))) return; save(list.filter(y => y.id !== x.id)); if (editing === x.id) reset(); }}>✕</button>
            </div>
          </div>
        );
      })}
      {open && (
        <>
          <input autoFocus aria-label="Deadline name" placeholder="What is the deadline?" value={name} onChange={e => setName(e.target.value)} />
          <input type="date" aria-label="Date" value={date} onChange={e => setDate(e.target.value)} />
          <label className="dl-time">Time (optional)<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
          <button type="button" className="main" onClick={submit} disabled={!name.trim() || !date}>{editing ? 'Save' : 'Add deadline'}</button>
        </>
      )}
    </Card>
  );
}
const tools = [
  ['recall', 'Recall Studio', 'Turn your lessons into flashcards and quizzes.'],
  ['focus', 'Focus', 'Start a timer'],
  ['pdf', 'PDF Tools', 'Scan and merge'],
  ['baon', 'Allowance', 'Add an expense'],
  ['grades', 'GWA', 'Check your grades'],
  ['math', 'Math Workspace', 'Write and solve'],
  ['companion', 'Companion & Goals', 'Goal puzzle, notes & custom pet'],
];

export default function Home() {
  const [list, setList] = useState(load);
  // Redraws the countdowns as the minutes pass.
  const [, setTick] = useState(0);
  useEffect(() => { const timer = setInterval(() => setTick(t => t + 1), 15_000); return () => clearInterval(timer); }, []);
  const name = useContext(NameContext);
  const { left } = baon.totals();
  const [ask, setAsk] = useState(0);
  const toDeadlines = () => {
    document.getElementById('deadlines')?.scrollIntoView({ behavior: 'smooth' });
    if (!list.length) setAsk(n => n + 1);
  };
  useEffect(() => {
    if (sessionStorage.getItem('juantools-goto') !== 'deadlines') return;
    sessionStorage.removeItem('juantools-goto');
    toDeadlines();
  }, []);
  const sorted = [...list].sort((a, b) => dueAt(a) - dueAt(b)); // overdue muna
  const next = sorted.find(x => minutesLeft(x) >= 0) ?? sorted[sorted.length - 1];
  const n = next ? daysLeft(next.date) : 0;
  const hour = new Date().getHours();
  const mood = next && minutesLeft(next) < 0 ? 'sad' : next && n <= 1 ? 'thinking' : hour >= 22 || hour < 5 ? 'sleepy' : 'happy';
  return (
    <>
      <div className="home-top wide">
        <section className="today">
          <div className="who"><h2>Today</h2><Mascot size={82} mood={mood} interactive hello={greeting(name)} /></div>
          {!list.length && <button type="button" className="more" onClick={toDeadlines}>No deadlines yet. Add one →</button>}
          {sorted.slice(0, 3).map(x => {
            return <p key={x.id}><span>{x.name}</span><b className={minutesLeft(x) < 0 ? 'late' : ''}>{countdown(x)}</b></p>;
          })}
          {list.length > 3 && <button type="button" className="more" onClick={toDeadlines}>+{list.length - 3} more deadline{list.length > 4 ? 's' : ''}</button>}
          <p><span>Allowance left</span><b>{peso(left)}</b></p>
          <a className="go" href="#recall">Study flashcards</a>
        </section>

        <nav className="tools" aria-label="Tools">
          {tools.map(([key, name, text]) => <a key={key} className={'t-' + key} href={'#' + key}><h2>{name}</h2><span>{text}</span></a>)}
        </nav>
      </div>

      <section className="fel-promo wide" aria-label="Fel Reviewers">
        <Mascot size={58} mood="thinking" />
        <div className="fel-copy">
          <h2>Wanna study Engineering?</h2>
          <p>Try out Fel Reviewers for quick engineering notes, formulas, and practice.</p>
        </div>
        <a className="cta fel-btn" href="https://fel-reviewers.web.app/" target="_blank" rel="noopener noreferrer">Try Fel Reviewers ↗</a>
      </section>

      <div className="home-bottom wide">
        <CalendarCard deadlines={list} />
        <div id="deadlines"><Deadlines list={list} setList={setList} ask={ask} /></div>
      </div>

      <section className="home-hero wide" aria-label="JuanTools study focus">
        <span className="hero-eyebrow">Study workspace</span>
        <div className="hero-line">
          <span className="hero-lead">Your space to</span>
          <GooeyText
            texts={['Focus', 'Recall', 'Create', 'Achieve']}
            morphTime={1.1}
            cooldownTime={0.65}
            className="hero-gooey"
            textClassName="hero-gooey-text"
          />
        </div>
      </section>
    </>
  );
}
