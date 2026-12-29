import { askDelete } from '../lib/confirm';
import { useEffect, useState } from 'react';
import Card from '../components/Card';
import { baon, peso } from '../data/baon';
import '../styles/home.css';

const categories = ['Food', 'Transport', 'School', 'Other'];
const MAX = 1_000_000;
/** Digits lang, hanggang 2 decimal, hanggang MAX. null = huwag tanggapin ang na-type. */
const clean = (raw: string) => {
  const v = raw.replace(/[,₱\s]/g, '');
  return /^\d*(\.\d{0,2})?$/.test(v) && Number(v) <= MAX ? v : null;
};

export default function Baon() {
  const [list, setList] = useState(baon.list);
  const [budget, setBudget] = useState(baon.budget);
  const [amount, setAmount] = useState('');
  const [budgetText, setBudgetText] = useState(baon.budget ? String(baon.budget) : '');
  const typed = (raw: string, set: (v: string) => void) => {
    const v = clean(raw);
    if (v === null) { setError(`Numbers only, up to ${peso(MAX)}.`); return null; }
    setError(''); set(v); return v;
  };
  const [name, setName] = useState('');
  const [cat, setCat] = useState(0);
  const [error, setError] = useState('');
  baon.list = list;
  baon.budget = budget;
  useEffect(() => { try { localStorage.setItem('juantools-baon', JSON.stringify({ budget, list })); } catch { /* puno */ } }, [budget, list]);
  const { spent, left } = baon.totals();

  const add = () => {
    const value = Number(amount);
    if (!(value > 0 && value <= MAX)) { setError(`Enter an amount above ₱0, up to ${peso(MAX)}.`); return; }
    setError('');
    const label = categories[cat];
    setList([{ id: Date.now(), icon: '', name: name.trim() || label, amount: value }, ...list]);
    setAmount('');
    setName('');
  };

  return (
    <>
      <Card wide>
        <p className="muted">{left < 0 ? 'Over budget' : 'Allowance left'}</p>
        <div className="big">{peso(Math.abs(left))}</div>
        <progress max={budget || 1} value={spent} aria-label="Budget spent" />
        <p className="muted">{peso(spent)} spent of {peso(budget)}</p>
        <label>Budget<input type="text" inputMode="decimal" value={budgetText} onChange={e => {
          const v = typed(e.target.value, setBudgetText);
          if (v !== null) setBudget(Number(v));
        }} /></label>
      </Card>
      <Card title="Add an expense">
        <div className="chips">
          {categories.map((label, i) => <button type="button" key={label} aria-pressed={i === cat} onClick={() => setCat(i)}>{label}</button>)}
        </div>
        <input type="text" inputMode="decimal" aria-label="Amount" placeholder="Amount (₱)" value={amount} onChange={e => { typed(e.target.value, setAmount); }} />
        <input aria-label="What for" placeholder="What for? (optional)" value={name} onChange={e => setName(e.target.value)} />
        <button type="button" className="main" onClick={add}>Add</button>
        {error && <p className="muted" role="alert">{error}</p>}
      </Card>
      <Card title="Expenses">
        {list.length === 0 && <p className="muted">No expenses yet.</p>}
        {list.map(e => (
          <div className="item" key={e.id}>
            <span>{e.name}</span><b>{peso(e.amount)}</b>
            <button type="button" aria-label={'Delete ' + e.name} onClick={async () => { if (await askDelete('Delete this expense?', e.name)) setList(list.filter(x => x.id !== e.id)); }}>✕</button>
          </div>
        ))}
      </Card>
    </>
  );
}
