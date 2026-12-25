import { useEffect, useState, type FormEvent } from 'react';
import Card from './Card';

type Task = { id: number; text: string; done: boolean };
const KEY = 'juantools-tasks';
const samples: Task[] = ['Read Chapter 3 RRL', 'Outline thesis intro', 'Practice math quiz'].map((text, id) => ({ id, text, done: false }));
const load = (): Task[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? samples; } catch { return samples; } };

export default function TaskCard() {
  const [tasks, setTasks] = useState(load);
  const [text, setText] = useState('');
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch { /* walang storage */ } }, [tasks]);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setTasks([...tasks, { id: Date.now(), text: text.trim(), done: false }]);
    setText('');
  };

  return (
    <Card title="Today’s Tasks">
      {tasks.map(t => (
        <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label className="task" style={{ flex: 1 }}>
            <input type="checkbox" checked={t.done} onChange={() => setTasks(tasks.map(x => x.id === t.id ? { ...x, done: !x.done } : x))} />
            <span style={{ textDecoration: t.done ? 'line-through' : 'none' }}>{t.text}</span>
          </label>
          <button type="button" aria-label={`Delete ${t.text}`} onClick={() => setTasks(tasks.filter(x => x.id !== t.id))}>✕</button>
        </div>
      ))}
      <form onSubmit={add} style={{ display: 'flex', gap: 8 }}>
        <input aria-label="New task" placeholder="+ Add new task" value={text} onChange={e => setText(e.target.value)} style={{ flex: 1, minWidth: 0 }} />
        <button type="submit" className="main" disabled={!text.trim()}>Save</button>
      </form>
      <p><b>Exam countdown:</b> Midterms in 3 days</p>
    </Card>
  );
}
