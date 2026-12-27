import { useContext, useEffect, useState } from 'react';
import { NameContext, greeting } from '../lib/greeting';
import CalendarCard from '../components/CalendarCard';
import Card from '../components/Card';
import Mascot from '../components/Mascot';
import { GooeyText } from '../components/ui/gooey-text-morphing';
import { baon, peso } from '../data/baon';
import {
  deadlineDaysLeft as daysLeft,
  downloadIcs,
  getNotifyEnabled,
  googleCalendarUrl,
  isNotifySupported,
  notifyDueDeadlines,
  setNotifyEnabled,
  type Deadline,
} from '../lib/deadlines';
import '../styles/home.css';
import '../styles/companion.css';

const KEY = 'juantools-deadlines';
const load = (): Deadline[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
};

function Deadlines({ list, setList, ask }: { list: Deadline[]; setList: (l: Deadline[]) => void; ask: number }) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [editing, setEditing] = useState(0);
  const [open, setOpen] = useState(false);
  const [notifyOn, setNotifyOn] = useState(getNotifyEnabled);
  const [notifyMsg, setNotifyMsg] = useState('');

  useEffect(() => { if (ask) setOpen(true); }, [ask]);
  useEffect(() => {
    if (notifyOn) notifyDueDeadlines(list);
  }, []);

  const save = (next: Deadline[]) => {
    setList(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* hindi ma-save */ }
  };
  const reset = () => { setName(''); setDate(''); setEditing(0); setOpen(false); };
  const submit = () => {
    if (!name.trim() || !date) return;
    const item = { id: editing || Date.now(), name: name.trim(), date };
    save([...list.filter(x => x.id !== item.id), item].sort((a, b) => a.date.localeCompare(b.date)));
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
    if (!isNotifySupported()) { setNotifyMsg('Notifications are not supported here. Use .ics or GCal instead.'); return; }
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
              {notifyOn ? '🔔 Reminders on' : '🔕 Reminders'}
            </button>
          )}
          {list.length > 0 && (
            <button type="button" className="dl-chip-btn" onClick={() => downloadIcs(list)}>
              📅 Export .ics
            </button>
          )}
          <button type="button" className="icon-btn" aria-label={open ? 'Close' : 'Add deadline'} aria-expanded={open} style={{ fontSize: 22, background: 'transparent', border: 0 }} onClick={() => (open ? reset() : setOpen(true))}>{open ? '✕' : '+'}</button>
        </div>
      </div>
      {notifyMsg && <p className="muted" role="status" style={{ textAlign: 'left', fontSize: 12.5 }}>{notifyMsg}</p>}
      {list.length === 0 && !open && <button type="button" onClick={() => setOpen(true)}>No deadlines yet. Add one</button>}
      {list.map(x => {
        const n = daysLeft(x.date);
        return (
          <div className="item" key={x.id} style={{ flexWrap: 'wrap' }}>
            <b className={'days' + (n < 0 ? ' overdue' : n <= 1 ? ' soon' : '')}>{n === 0 ? '!' : Math.abs(n)}<small>{n < 0 ? 'overdue' : n === 0 ? 'today' : n === 1 ? 'day' : 'days'}</small></b>
            <span style={{ flex: 1, minWidth: 120 }}>{x.name}</span>
            <div className="dl-item-actions">
              <button type="button" className="dl-mini" title="Download .ics for Apple/Android/Outlook calendar" onClick={() => downloadIcs([x], `${x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'deadline'}.ics`)}>.ics</button>
              <a className="dl-mini" href={googleCalendarUrl(x)} target="_blank" rel="noopener noreferrer" title="Add to Google Calendar">GCal</a>
              <button type="button" className="dl-mini" onClick={() => { setEditing(x.id); setName(x.name); setDate(x.date); setOpen(true); }}>Edit</button>
              <button type="button" className="icon-btn" aria-label={'Delete ' + x.name} onClick={() => { save(list.filter(y => y.id !== x.id)); if (editing === x.id) reset(); }}>✕</button>
            </div>
          </div>
        );
      })}
      {open && (
        <>
          <input autoFocus aria-label="Deadline name" placeholder="What is the deadline?" value={name} onChange={e => setName(e.target.value)} />
          <input type="date" aria-label="Date" value={date} onChange={e => setDate(e.target.value)} />
          <button type="button" className="main" onClick={submit} disabled={!name.trim() || !date}>{editing ? 'Save' : 'Add deadline'}</button>
        </>
      )}
    </Card>
  );
}
const dueText = (n: number) => (n < 0 ? 'overdue' : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : `due in ${n} days`);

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
  const next = list.find(x => daysLeft(x.date) >= 0) ?? list[list.length - 1];
  const n = next ? daysLeft(next.date) : 0;
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date)); // overdue muna
  const hour = new Date().getHours();
  const mood = next && n < 0 ? 'sad' : next && n <= 1 ? 'thinking' : hour >= 22 || hour < 5 ? 'sleepy' : 'happy';
  return (
    <>
      <div className="home-top wide">
        <section className="today">
          <div className="who"><h2>Today</h2><Mascot size={82} mood={mood} interactive hello={greeting(name)} /></div>
          {!list.length && <button type="button" className="more" onClick={toDeadlines}>No deadlines yet. Add one →</button>}
          {sorted.slice(0, 3).map(x => {
            const d = daysLeft(x.date);
            return <p key={x.id}><span>{x.name}</span><b className={d < 0 ? 'late' : ''}>{dueText(d)}</b></p>;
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
