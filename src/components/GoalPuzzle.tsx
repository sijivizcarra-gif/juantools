import { askDelete } from '../lib/confirm';
import { useEffect, useState, type FormEvent } from 'react';
import Card from './Card';
import Mascot from './Mascot';

type Goal = { id: number; text: string; done: boolean };
const KEY = 'juantools-goals';
const pieceColors = [
  'var(--block-lime)',
  'var(--block-lilac)',
  'var(--block-coral)',
  'var(--block-mint)',
  'var(--block-cream)',
  'var(--block-pink)',
];

const starterGoals: Goal[] = [
  { id: 1, text: 'Finish 1 Pomodoro session', done: false },
  { id: 2, text: 'Review flashcards today', done: false },
  { id: 3, text: 'Log today’s expenses', done: false },
  { id: 4, text: 'Plan tomorrow’s tasks', done: false },
];

const loadGoals = (): Goal[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(raw) ? raw : starterGoals;
  } catch {
    return starterGoals;
  }
};

export default function GoalPuzzle() {
  const [goals, setGoals] = useState<Goal[]>(loadGoals);
  const [text, setText] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(goals)); } catch { /* walang storage */ }
  }, [goals]);

  const doneCount = goals.filter(g => g.done).length;
  const pct = goals.length ? Math.round((doneCount / goals.length) * 100) : 0;
  const complete = goals.length > 0 && doneCount === goals.length;
  const cols = goals.length <= 4 ? 2 : goals.length <= 6 ? 3 : 4;

  const add = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setGoals(prev => [...prev, { id: Date.now(), text: trimmed, done: false }]);
    setText('');
  };

  const toggle = (id: number) => {
    setGoals(prev => prev.map(g => (g.id === id ? { ...g, done: !g.done } : g)));
  };

  const saveEdit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || editId === null) return;
    setGoals(prev => prev.map(g => (g.id === editId ? { ...g, text: trimmed } : g)));
    setEditId(null);
    setDraft('');
  };

  const remove = async (id: number) => {
    if (!(await askDelete('Delete this goal?', goals.find(g => g.id === id)?.text ?? 'Goal'))) return;
    setGoals(prev => prev.filter(g => g.id !== id));
    if (editId === id) { setEditId(null); setDraft(''); }
  };

  return (
    <Card className="goal-card wide">
      <div className="goal-head">
        <div>
          <h2>Achievement Goal Puzzle</h2>
          <p className="goal-sub">Check off goals to snap pastel pieces into place.</p>
        </div>
        <span className={`goal-badge${complete ? ' win' : ''}`}>{doneCount}/{goals.length} · {pct}%</span>
      </div>

      <progress max={goals.length || 1} value={doneCount} aria-label="Goals completed" />

      <div className={`puzzle-board${complete ? ' complete' : ''}`}>
        <div className="puzzle-backdrop" aria-hidden="true">
          <Mascot size={complete ? 96 : 76} mood={complete ? 'excited' : 'happy'} />
          {complete && <p className="puzzle-win-text">Puzzle complete! Proud of you!</p>}
        </div>

        {goals.length > 0 ? (
          <div className="puzzle-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {goals.map((g, i) => (
              <button
                key={g.id}
                type="button"
                className={`puzzle-piece${g.done ? ' snapped' : ''}`}
                style={{ '--piece-bg': pieceColors[i % pieceColors.length] } as React.CSSProperties}
                aria-pressed={g.done}
                title={g.done ? 'Completed — click to undo' : 'Click to complete goal'}
                onClick={() => toggle(g.id)}
              >
                <span className="piece-num">#{i + 1}</span>
                <span className="piece-label">{g.text}</span>
                <span className="piece-state" aria-hidden="true">{g.done ? '✓' : '＋'}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">Add a personal goal below to start your puzzle!</p>
        )}
      </div>

      <div className="goal-list">
        {goals.map(g => (
          editId === g.id ? (
            <form key={g.id} className="goal-edit-row" onSubmit={saveEdit}>
              <input
                autoFocus
                aria-label="Edit goal"
                value={draft}
                onChange={e => setDraft(e.target.value)}
              />
              <button type="submit" className="main" disabled={!draft.trim()}>Save</button>
              <button type="button" onClick={() => setEditId(null)}>Cancel</button>
            </form>
          ) : (
            <div key={g.id} className="item goal-row">
              <label className="task" style={{ flex: 1 }}>
                <input type="checkbox" checked={g.done} onChange={() => toggle(g.id)} />
                <span style={{ textDecoration: g.done ? 'line-through' : 'none' }}>{g.text}</span>
              </label>
              <button type="button" onClick={() => { setEditId(g.id); setDraft(g.text); }}>Edit</button>
              <button type="button" className="icon-btn" aria-label={`Delete ${g.text}`} onClick={() => remove(g.id)}>✕</button>
            </div>
          )
        ))}
      </div>

      <form className="goal-add" onSubmit={add}>
        <input
          aria-label="New goal"
          placeholder="+ Add a personal goal (e.g. Finish problem set)"
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <button type="submit" className="main" disabled={!text.trim()}>Add goal</button>
      </form>
    </Card>
  );
}
