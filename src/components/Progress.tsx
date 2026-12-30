import { percent, trend, type Score } from '../lib/progress';

export default function Progress({ attempts }: { attempts: Score[] }) {
  const { sorted, now, change } = trend(attempts);
  if (!sorted.length) return <section className="card"><p className="muted">No quizzes yet. Finish a quiz to see your progress here.</p></section>;
  const day = (at: number) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return (
    <>
      {now !== undefined && change !== undefined && (
        <section className="pg-hero">
          <small>Average of your last 3 quizzes</small>
          <b>{now}%</b>
          <span>{change === 0 ? 'Same as the 3 before' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)} points from the 3 before`}</span>
        </section>
      )}
      <section className="card">
        <h3>Recent scores</h3>
        <div className="pg-bars" aria-hidden="true">
          {sorted.slice(0, 8).reverse().map(a => <span key={a.name + a.at}><i style={{ height: Math.max(4, percent(a)) + '%' }} /><small>{percent(a)}</small></span>)}
        </div>
        {sorted.slice(0, 6).map(a => <p className="subj-head" key={a.name + a.at}><span>{a.name}<br /><small>{day(a.at)}</small></span><b>{a.score}/{a.total}</b></p>)}
        {now === undefined && <p className="muted">Take {6 - sorted.length} more quiz{6 - sorted.length > 1 ? 'zes' : ''} to see if you are improving.</p>}
      </section>
    </>
  );
}
