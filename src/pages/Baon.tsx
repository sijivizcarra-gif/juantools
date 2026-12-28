import { askDelete } from '../lib/confirm';
import { useState } from 'react';
import Card from '../components/Card';
import { baon, peso } from '../data/baon';
import '../styles/home.css';

const categories = ['Food', 'Transport', 'School', 'Other'];
const MAX = 1_000_000;

export default function Baon() {
  const [list, setList] = useState(baon.list);
  const [budget, setBudget] = useState(baon.budget);
  const [amount, setAmount] = useState('');
  const [name, setName] = useState('');
  const [cat, setCat] = useState(0);
  const [error, setError] = useState('');
  baon.list = list;
  baon.budget = budget;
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
        <label>Budget<input type="number" inputMode="decimal" min={0} max={MAX} value={budget || ''} onChange={e => {
          const next = Number(e.target.value);
          if (next >= 0 && next <= MAX) { setBudget(next); setError(''); } else setError(`Budget must be from ₱0 to ${peso(MAX)}.`);
        }} /></label>
      </Card>
      <Card title="Add an expense">
        <div className="chips">
          {categories.map((label, i) => <button type="button" key={label} aria-pressed={i === cat} onClick={() => setCat(i)}>{label}</button>)}
        </div>
        <input type="number" inputMode="decimal" aria-label="Amount" placeholder="Amount (₱)" value={amount} onChange={e => setAmount(e.target.value)} />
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
