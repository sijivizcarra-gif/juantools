import { useState } from 'react';
import { make, type Style } from './maker';

const styles: [Style, string][] = [['equations', 'Equations'], ['word', 'Word problems'], ['mixed', 'Mixed']];

export default function Maker({ noteId, onClose }: { noteId: string; onClose: () => void }) {
  const [file, setFile] = useState<File>();
  const [style, setStyle] = useState<Style>('mixed');
  const [count, setCount] = useState('6');
  const n = Number(count), valid = Number.isInteger(n) && n >= 1 && n <= 30;
  return <>
    <div className="mw-shade" onClick={onClose} />
    <section className="mw-maker" role="dialog" aria-label="Make problems">
      <b>Make problems from a lesson</b>
      <label className="mw-file">{file ? file.name : 'Choose PDF or PPTX'}<input type="file" accept=".pdf,.pptx" onChange={e => setFile(e.target.files?.[0])} /></label>
      <div className="mw-seg" role="group" aria-label="Problem style">{styles.map(([k, name]) => <button type="button" key={k} aria-pressed={style === k} onClick={() => setStyle(k)}>{name}</button>)}</div>
      <label>How many (1 to 30) <input type="number" inputMode="numeric" min={1} max={30} value={count} onChange={e => setCount(e.target.value)} /></label>
      <small>The lesson text is sent to the AI. AI answers can be wrong, so check them.</small>
      <button type="button" className="main" disabled={!file || !valid} onClick={() => { make(noteId, file!, style, n); onClose(); }}>Make problems</button>
      <button type="button" onClick={onClose}>Cancel</button>
    </section>
  </>;
}
