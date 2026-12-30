import { useState, type FormEvent } from 'react';
import Card from '../components/Card';
import { dueAt, type Deadline } from '../lib/deadlines';

const KEY = 'juantools-deadlines';
const read = (): Deadline[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const back = () => { sessionStorage.setItem('juantools-goto', 'deadlines'); location.hash = 'home'; };

export default function DeadlinePage() {
  const [old] = useState(() => read().find(x => x.id === Number(sessionStorage.getItem('juantools-goto-edit'))));
  const [name, setName] = useState(old?.name ?? '');
  // Pipiliin ang petsa, ita-type ang oras. Ang app ang magkukuwenta ng natitirang araw.
  const [date, setDate] = useState(old?.date ?? '');
  const [h24, m] = old?.time ? old.time.split(':').map(Number) : [];
  const [hour, setHour] = useState(h24 === undefined ? '' : String(h24 % 12 || 12));
  const [minute, setMinute] = useState(m === undefined ? '' : String(m).padStart(2, '0'));
  const [pm, setPm] = useState(h24 === undefined || h24 >= 12);
  const two = (n: number) => String(n).padStart(2, '0');
  const badTime = (hour !== '' && (+hour < 1 || +hour > 12)) || +minute > 59 || (hour === '' && minute !== '');
  // Walang oras: hanggang 11:59 PM ng araw na iyon.
  const time = hour === '' ? undefined : `${two((+hour % 12) + (pm ? 12 : 0))}:${two(+minute)}`;
  const due = date && !badTime ? dueAt({ date, time }) : 0;
  const mins = due ? Math.floor((due - Date.now()) / 60000) : 0;
  const unit = (n: number, u: string) => (n ? `${n} ${u}${n === 1 ? '' : 's'} ` : '');
  const left = `${unit(Math.floor(mins / 1440), 'day')}${unit(Math.floor(mins / 60) % 24, 'hr')}${unit(mins % 60, 'min')}`;
  const [error, setError] = useState('');
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || mins <= 0) return;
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
        <label>Deadline date<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
        <fieldset className="dl-left">
          <legend>Time (leave blank for 11:59 PM)</legend>
          <label><input inputMode="numeric" maxLength={2} placeholder="11" value={hour} onChange={e => setHour(e.target.value.replace(/\D/g, ''))} />Hour</label>
          <label><input inputMode="numeric" maxLength={2} placeholder="59" value={minute} onChange={e => setMinute(e.target.value.replace(/\D/g, ''))} />Minute</label>
          <button type="button" aria-label="Switch AM or PM" onClick={() => setPm(!pm)}>{pm ? 'PM' : 'AM'}</button>
        </fieldset>
        {badTime && <p role="alert">Use an hour from 1 to 12 and a minute from 0 to 59.</p>}
        {!!due && <p role="status" className="dl-count">{mins > 0 ? <><b>{left || 'Less than a minute '}</b>left</> : 'That date and time has already passed.'}</p>}
        <button type="submit" className="main" disabled={!name.trim() || mins <= 0}>Save</button>
        <button type="button" onClick={back}>Cancel</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </Card>
  );
}
