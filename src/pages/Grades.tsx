import { askDelete } from '../lib/confirm';
import { useState } from 'react';
import Card from '../components/Card';

export default function Grades() {
  const [subjects, setSubjects] = useState<{ name: string; units: number; grade: number }[]>([]);
  const [f, setF] = useState<Record<string, string>>({});
  const field = (key: string, label: string) => <input inputMode={key === 'name' ? 'text' : 'decimal'} aria-label={label} placeholder={label} value={f[key] ?? ''} onChange={e => setF({ ...f, [key]: e.target.value })} />;
  const units = subjects.reduce((n, s) => n + s.units, 0);
  const gwa = units ? (subjects.reduce((n, s) => n + s.units * s.grade, 0) / units).toFixed(2) : '—';
  const add = () => {
    const u = Number(f.units), g = Number(f.grade);
    if (!(u > 0 && g > 0)) return;
    setSubjects([...subjects, { name: f.name?.trim() || 'Subject', units: u, grade: g }]);
    setF({ ...f, name: '', units: '', grade: '' });
  };
  const weight = Number(f.weight) / 100;
  const need = f.cs && f.target && weight > 0 && weight <= 1 ? (Number(f.target) - Number(f.cs) * (1 - weight)) / weight : null;
  return (
    <>
      <Card title="Grade & GWA">
        <p className="big">{gwa}</p>
        {subjects.map((s, i) => (
          <div className="item" key={i}><span>{s.name} · {s.units} units</span><b>{s.grade.toFixed(2)}</b>
            <button type="button" aria-label={'Delete ' + s.name} onClick={async () => { if (await askDelete('Delete this subject?', s.name || 'Subject')) setSubjects(subjects.filter((_, j) => j !== i)); }}>✕</button></div>
        ))}
        {field('name', 'Subject')}{field('units', 'Units')}{field('grade', 'Grade (e.g. 1.50)')}
        <button type="button" className="main" onClick={add}>Add subject</button>
      </Card>
      <Card title="Target finals score">
        {field('cs', 'Class standing (%)')}{field('weight', 'Finals weight (%)')}{field('target', 'Target grade (%)')}
        <p className="muted" role="status">{need === null ? 'Fill in all three to see the result.' : need > 100 ? `You would need ${need.toFixed(1)}%, which is over 100.` : `You need ${Math.max(0, need).toFixed(1)}% on the finals.`}</p>
      </Card>
    </>
  );
}
