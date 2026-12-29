import { askDelete } from '../lib/confirm';
import { useEffect, useState } from 'react';
import Card from '../components/Card';

export default function Grades() {
  const [subjects, setSubjects] = useState<{ name: string; units: number; grade: number }[]>(() => {
    try { const v = JSON.parse(localStorage.getItem('juantools-grades') ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
  });
  useEffect(() => { try { localStorage.setItem('juantools-grades', JSON.stringify(subjects)); } catch { /* puno */ } }, [subjects]);
  const [f, setF] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const field = (key: string, label: string, hint: string) => <label style={{ display: 'grid', gap: 4 }}><span className="muted">{label}</span><input inputMode={key === 'name' ? 'text' : 'decimal'} placeholder={hint} value={f[key] ?? ''} onChange={e => { setF({ ...f, [key]: e.target.value }); setError(''); }} /></label>;
  const units = subjects.reduce((n, s) => n + s.units, 0);
  const gwa = units ? (subjects.reduce((n, s) => n + s.units * s.grade, 0) / units).toFixed(2) : '—';
  const add = () => {
    const u = Number(f.units), g = Number(f.grade);
    if (!(u > 0 && u <= 30)) { setError('Units must be a number above 0, up to 30.'); return; }
    if (!(g > 0 && g <= 100)) { setError('Grade must be a number above 0, up to 100.'); return; }
    // 1.00–5.00 o percent: hindi puwedeng maghalo sa iisang GWA.
    if (subjects.some(s => (s.grade <= 5) !== (g <= 5))) { setError('Use one grading scale only: 1.00–5.00 or percent.'); return; }
    setSubjects([...subjects, { name: f.name?.trim() || 'Subject', units: u, grade: g }]);
    setF({ ...f, name: '', units: '', grade: '' });
  };
  const weight = Number(f.weight) / 100;
  const need = f.cs && f.target && weight > 0 && weight <= 1 ? (Number(f.target) - Number(f.cs) * (1 - weight)) / weight : null;
  return (
    <>
      <Card title="Grade & GWA">
        {units ? <p className="big">{gwa}</p> : <p className="muted">Add a subject to see your GWA.</p>}
        {subjects.map((s, i) => (
          <div className="item" key={i}><span>{s.name} · {s.units} units</span><b>{s.grade.toFixed(2)}</b>
            <button type="button" aria-label={'Delete ' + s.name} onClick={async () => { if (await askDelete('Delete this subject?', s.name || 'Subject')) setSubjects(subjects.filter((_, j) => j !== i)); }}>✕</button></div>
        ))}
        {field('name', 'Subject', 'e.g. Math')}{field('units', 'Units', 'e.g. 3')}{field('grade', 'Grade', '1.50 or 90')}
        <button type="button" className="main" onClick={add}>Add subject</button>
        {error && <p className="muted" role="alert">{error}</p>}
      </Card>
      <Card title="Target finals score">
        <p className="muted">Find the score you need on the finals.</p>
        {field('cs', 'Class standing (%)', 'e.g. 80')}{field('weight', 'Finals weight (%)', 'e.g. 40')}{field('target', 'Target final grade (%)', 'e.g. 85')}
        <p className="muted" role="status">{need === null ? 'Fill in all three to see the result.' : need > 100 ? `You would need ${need.toFixed(1)}%, which is over 100.` : `You need ${Math.max(0, need).toFixed(1)}% on the finals.`}</p>
      </Card>
    </>
  );
}
