import { useState, type FormEvent } from 'react';
import Card from '../components/Card';
import { dueAt, type Deadline } from '../lib/deadlines';

const KEY = 'juantools-deadlines';
const read = (): Deadline[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const back = () => { sessionStorage.setItem('juantools-goto', 'deadlines'); location.hash = 'home'; };

export default function DeadlinePage() {
  const [old] = useState(() => read().find(x => x.id === Number(sessionStorage.getItem('juantools-goto-edit'))));
  const [name, setName] = useState(old?.name ?? '');
  const [date, setDate] = useState(old?.date ?? '');
  const [time, setTime] = useState(old?.time ?? '');
  const [error, setError] = useState('');
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !date) return;
    const item = { id: old?.id ?? Date.now(), name: name.trim(), date, ...(time ? { time } : {}) };
    try {
      localStorage.setItem(KEY, JSON.stringify([...read().filter(x => x.id !== item.id), item].sort((a, b) => dueAt(a) - dueAt(b))));
      back();
    } catch { setError('Could not save. Your phone storage may be full.'); }
  };
  return (
    <Card title={old ? 'Edit deadline' : 'New deadline'} wide>
      <form className="dl-form" onSubmit={save}>
        <label>Title<input autoFocus required value={name} onChange={e => setName(e.target.value)} /></label>
        <label>Date<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
        <label>Hour and minute (optional)<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
        <button type="submit" className="main" disabled={!name.trim() || !date}>Save</button>
        <button type="button" onClick={back}>Cancel</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </Card>
  );
}
