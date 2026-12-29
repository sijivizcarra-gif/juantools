import { useState, type FormEvent } from 'react';
import Card from '../components/Card';
import { dueAt, type Deadline } from '../lib/deadlines';

const KEY = 'juantools-deadlines';
const read = (): Deadline[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const back = () => { sessionStorage.setItem('juantools-goto', 'deadlines'); location.hash = 'home'; };

export default function DeadlinePage() {
  const [old] = useState(() => read().find(x => x.id === Number(sessionStorage.getItem('juantools-goto-edit'))));
  const [name, setName] = useState(old?.name ?? '');
  // Natitirang oras ang tina-type; ang petsa at oras ay kinukuwenta mula ngayon.
  const [left, setLeft] = useState(() => {
    const mins = old ? Math.max(0, Math.round((dueAt(old) - Date.now()) / 60000)) : 0;
    return mins ? [String(Math.floor(mins / 1440)), String(Math.floor(mins / 60) % 24), String(mins % 60)] : ['', '', ''];
  });
  const [days, hours, mins] = left.map(Number);
  const total = days! * 1440 + hours! * 60 + mins!;
  const due = new Date(Date.now() + total * 60000);
  const [error, setError] = useState('');
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !total) return;
    const two = (n: number) => String(n).padStart(2, '0');
    const at = new Date(Date.now() + total * 60000);
    const date = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`, time = `${two(at.getHours())}:${two(at.getMinutes())}`;
    const item = { id: old?.id ?? Date.now(), name: name.trim(), date, time };
    try {
      localStorage.setItem(KEY, JSON.stringify([...read().filter(x => x.id !== item.id), item].sort((a, b) => dueAt(a) - dueAt(b))));
      back();
    } catch { setError('Could not save. Your phone storage may be full.'); }
  };
  return (
    <Card title={old ? 'Edit deadline' : 'New deadline'} wide>
      <form className="dl-form" onSubmit={save}>
        <label>Title<input autoFocus required value={name} onChange={e => setName(e.target.value)} /></label>
        <fieldset className="dl-left">
          <legend>Time left</legend>
          {['Days', 'Hours', 'Mins'].map((label, k) => (
            <label key={label}><input inputMode="numeric" pattern="[0-9]*" maxLength={k ? 2 : 3} placeholder="0" value={left[k]}
              onChange={e => setLeft(left.map((v, n) => n === k ? e.target.value.replace(/\D/g, '') : v))} />{label}</label>
          ))}
        </fieldset>
        {total > 0 && <p role="status">Due {due.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>}
        <button type="submit" className="main" disabled={!name.trim() || !total}>Save</button>
        <button type="button" onClick={back}>Cancel</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </Card>
  );
}
