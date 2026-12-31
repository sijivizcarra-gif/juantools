import { useState } from 'react';
import { readScheduleDetail } from '../lib/schedRead';
import type { Found } from '../lib/schedParse';
import type { Layout } from '../lib/schedLayout';
import { LAYOUT_NAME, review, type Row } from '../lib/schedReview';
import { dayName, WEEK } from '../lib/schedule';

export default function ScheduleImport({ onSave, onClose }: { onSave: (rows: Found[]) => void; onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>();
  const [layout, setLayout] = useState<Layout>('list');
  const [found, setFound] = useState(0);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const pick = async (file?: File) => {
    if (!file) return;
    setError(''); setBusy('Opening the file');
    try {
      const reading = await readScheduleDetail(file, setBusy);
      if (!reading.items.length) setError('No schedule was found. Try a clearer picture or the original PDF, or add it by hand.');
      else { setLayout(reading.layout); setFound(reading.items.length); setRows(reading.items.map((f, i) => ({ ...f, id: String(i), keep: true }))); }
    } catch (e) { setError(e instanceof Error ? e.message : 'The file could not be read.'); }
    setBusy('');
  };
  const set = (id: string, part: Partial<Row>) => setRows(rows!.map(r => (r.id === id ? { ...r, ...part } : r)));
  const rv = review(rows ?? []);
  const chosen = rows?.filter(r => r.keep) ?? [];
  return (
    <div className="card sch-import">
      <h2>Import schedule</h2>
      {!rows && <>
        <p className="muted">Choose a picture, PDF or PPTX. It is read on this phone only.</p>
        <label className="sch-file">{busy || 'Choose file'}<input type="file" accept="image/*,.pdf,.pptx" disabled={!!busy} onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {busy && <div className="spinner" role="status" aria-label="Reading" />}
      </>}
      {error && <p className="sch-warn" role="alert">{error}</p>}
      {rows && <>
        <p className="muted">{LAYOUT_NAME[layout]}: {found} found. Check every line before saving. Reading can be wrong.</p>
        {rv.flagged > 0 && <p className="sch-warn" role="alert">{rv.flagged} line{rv.flagged > 1 ? 's need' : ' needs'} a fix or must be removed before saving.</p>}
        {rows.map(r => (
          <fieldset key={r.id} className={rv.problems[r.id] && r.keep ? 'bad' : ''}>
            <label className="keep"><input type="checkbox" checked={r.keep} onChange={e => set(r.id, { keep: e.target.checked })} /> Keep</label>
            {rv.problems[r.id] && <p className="sch-warn">{rv.problems[r.id]!.join('; ')}</p>}
            <input aria-label="Subject" placeholder="Subject" value={r.subject} maxLength={60} onChange={e => set(r.id, { subject: e.target.value })} />
            <div className="sch-row">
              <input aria-label="Start" type="time" value={r.start} onChange={e => set(r.id, { start: e.target.value })} />
              {r.kind === 'class' && <input aria-label="End" type="time" value={r.end} onChange={e => set(r.id, { end: e.target.value })} />}
            </div>
            <input aria-label="Room" placeholder="Room (optional)" value={r.room} maxLength={60} onChange={e => set(r.id, { room: e.target.value })} />
            {r.kind === 'class' && r.day < 0 && <select aria-label="Day" value={r.day} onChange={e => set(r.id, { day: Number(e.target.value) })}><option value={-1}>Choose day</option>{WEEK.map(d => <option key={d} value={d}>{dayName(d)}</option>)}</select>}
            {r.kind === 'exam' && <input aria-label="Date" type="date" value={r.date} onChange={e => set(r.id, { date: e.target.value })} />}
            {r.kind === 'exam' && <input aria-label="Exam type" placeholder="Exam type (optional)" value={r.type} maxLength={30} onChange={e => set(r.id, { type: e.target.value })} />}
          </fieldset>
        ))}
        <button type="button" className="sch-main" disabled={!rv.canSave} onClick={() => onSave(chosen)}>Save {rv.kept}</button>
      </>}
      <button type="button" disabled={!!busy} onClick={onClose}>Cancel</button>
    </div>
  );
}
