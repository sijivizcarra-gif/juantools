import { useEffect, useState } from 'react';
import Card from './Card';
import { clock, examAt, load, until, type Exam } from '../lib/schedule';

/** Paparating na exam at quiz, pinakamalapit muna. */
export default function ExamCard() {
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(n => n + 1), 60_000); return () => clearInterval(id); }, []);
  const now = new Date();
  const list = load<Exam>('juantools-exams').filter(e => examAt(e) > now).sort((a, b) => +examAt(a) - +examAt(b));
  return (
    <Card>
      <h2>Upcoming exams &amp; quizzes</h2>
      {!list.length && <p className="muted">Nothing coming up.</p>}
      {list.slice(0, 3).map(e => (
        <div className="item" key={e.id}>
          <span style={{ flex: 1, minWidth: 0 }}>{e.subject} · {e.type}
            <small className="dl-when">{examAt(e).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}{e.time && ` · ${clock(e.time)}`}{e.room && ` · ${e.room}`}</small>
          </span>
          <b style={{ whiteSpace: 'nowrap' }}>{until(+examAt(e) - +now)}</b>
        </div>
      ))}
      {list.length > 3 && <p className="muted">+{list.length - 3} more</p>}
      <a className="cta" href="#schedule" onClick={() => sessionStorage.setItem('juantools-goto-exams', '1')}>{list.length ? 'Open exams' : 'Add exam or quiz'}</a>
    </Card>
  );
}
