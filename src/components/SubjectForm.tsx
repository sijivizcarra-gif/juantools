import { useState } from 'react';
import ColorWheel from './ColorWheel';
import { COLORS, newSubject, type Subject } from '../lib/subjects';

export default function SubjectForm({ subject, onSave, onClose }: { subject?: Subject; onSave: (s: Subject) => void; onClose: () => void }) {
  const [name, setName] = useState(subject?.name ?? '');
  const [color, setColor] = useState(subject?.color ?? COLORS[0]!);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={subject ? 'Edit subject' : 'New subject'}>
      <section className="card">
        <h2>{subject ? 'Edit subject' : 'New subject'}</h2>
        <input aria-label="Subject name" placeholder="Subject name" maxLength={40} value={name} onChange={e => setName(e.target.value)} />
        <ColorWheel color={color} onChange={setColor} />
        <button type="button" className="main" disabled={!name.trim()} onClick={() => onSave(subject ? { ...subject, name: name.trim(), color } : newSubject(name, color))}>Save subject</button>
        <button type="button" onClick={onClose}>Cancel</button>
      </section>
    </div>
  );
}
