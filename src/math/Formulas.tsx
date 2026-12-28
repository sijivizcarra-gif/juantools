import { askDelete } from '../lib/confirm';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { loadLessons, saveLessons, subscribe, type Formula, type Lesson } from '../lib/formulas';
import { reference } from './reference';

const render = (tex: string) => katex.renderToString(tex, { displayMode: true, throwOnError: false, strict: 'ignore' });
function Tex({ tex }: { tex: string }) {
  const html = useMemo(() => render(tex), [tex]);
  return <div className="fx-tex" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The A4 copy. It waits off screen, and only it is printed while this sheet shows personal formulas. */
function PrintSheet({ lessons }: { lessons: Lesson[] }) {
  const box = useRef<HTMLDivElement>(null);
  // Long formulas are made smaller so nothing is clipped at the edge of the paper.
  const shrink = () => box.current?.querySelectorAll<HTMLElement>('.fx-tex').forEach(el => {
    el.style.fontSize = '';
    const wide = el.querySelector<HTMLElement>('.katex-html');
    if (!wide) return;
    const need = Array.from(wide.children).reduce((n, c) => n + c.getBoundingClientRect().width, 0);
    if (need > el.clientWidth) el.style.fontSize = `${Math.floor(el.clientWidth / need * 95)}%`;
  });
  useLayoutEffect(() => { shrink(); void document.fonts.ready.then(shrink); });
  useEffect(() => {
    document.documentElement.classList.add('fx-printing');
    return () => document.documentElement.classList.remove('fx-printing');
  }, []);
  return createPortal(<div className="fx-print" ref={box}>
    <style>{'@page{size:A4;margin:15mm}'}</style>
    {lessons.map(l => <section key={l.id}>
      {l.formulas.map((f, i) => <div className="fx-keep" key={f.id}>
        {i === 0 && <h2>{l.title}</h2>}
        {f.name && <h3>{f.name}</h3>}
        <Tex tex={f.tex} />
      </div>)}
    </section>)}
  </div>, document.body);
}

export default function Formulas({ onClose }: { onClose: () => void }) {
  const lessons = useSyncExternalStore(subscribe, loadLessons);
  const [tab, setTab] = useState<'built' | 'mine'>('built');
  const [topic, setTopic] = useState(0);
  const [edit, setEdit] = useState<Formula>();
  const [error, setError] = useState('');
  const save = (next: Lesson[]) => {
    const ok = saveLessons(next);
    setError(ok ? '' : 'Not saved: storage is full or blocked.');
    return ok;
  };
  const change = (lesson: Lesson, formulas: Formula[]) => save(lessons.map(l => (l.id === lesson.id ? { ...l, formulas } : l)));
  const rename = (lesson: Lesson) => {
    const title = prompt('Lesson name', lesson.title)?.trim();
    if (!title) return;
    // Renaming to the name of another lesson joins the two.
    const other = lessons.find(l => l.id !== lesson.id && l.title.toLowerCase() === title.toLowerCase());
    save(other ? lessons.flatMap(l => (l.id === other.id ? [{ ...l, formulas: [...l.formulas, ...lesson.formulas] }] : l.id === lesson.id ? [] : [l]))
      : lessons.map(l => (l.id === lesson.id ? { ...l, title } : l)));
  };

  return <section className="fx" role="dialog" aria-label="Formulas">
    <div className="fx-head">
      <b>Formulas</b>
      <button type="button" aria-label="Close formulas" onClick={onClose}>×</button>
    </div>
    <div className="mw-seg" role="group" aria-label="Formula source">
      <button type="button" aria-pressed={tab === 'built'} onClick={() => setTab('built')}>Reference</button>
      <button type="button" aria-pressed={tab === 'mine'} onClick={() => setTab('mine')}>Personal formulas</button>
    </div>
    {error && <p className="mw-error" role="alert">{error}</p>}
    {tab === 'built' ? <>
      <select aria-label="Topic" value={topic} onChange={e => setTopic(Number(e.target.value))}>
        {reference.map((g, i) => <option key={g.title} value={i}>{g.title}</option>)}
      </select>
      <div className="fx-body" key={topic}>
        {reference[topic]!.items.map(([name, tex]) => <article key={name}><h3>{name}</h3><Tex tex={tex} /></article>)}
      </div>
    </> : <div className="fx-body">
      {!lessons.length && <p className="fx-empty">No formulas yet. Upload a lesson that has formulas in Recall, or use “Make problems (AI)” here. Formulas found in the file are saved on this device.</p>}
      {lessons.length > 0 && <>
        <button type="button" className="fx-go" onClick={() => window.print()}>Download / Print</button>
        <small>Found by AI in your files. Check them against your lesson. To get a PDF, choose Save as PDF in the print dialog.</small>
        <PrintSheet lessons={lessons} />
      </>}
      {lessons.map(l => <details key={l.id} open>
        <summary>{l.title} ({l.formulas.length})</summary>
        <button type="button" onClick={() => rename(l)}>Rename lesson</button>
        {l.formulas.map(f => (edit?.id === f.id ? <article key={f.id}>
          <label>Name<input value={edit.name} maxLength={80} onChange={e => setEdit({ ...edit, name: e.target.value })} /></label>
          <label>Formula (LaTeX)<textarea rows={3} value={edit.tex} maxLength={300} spellCheck={false} autoCapitalize="off" onChange={e => setEdit({ ...edit, tex: e.target.value })} /></label>
          <Tex tex={edit.tex} />
          <div className="fx-row">
            <button type="button" disabled={!edit.tex.trim()} onClick={() => { if (change(l, l.formulas.map(x => (x.id === f.id ? edit : x)))) setEdit(undefined); }}>Save</button>
            <button type="button" onClick={() => setEdit(undefined)}>Cancel</button>
          </div>
        </article> : <article key={f.id}>
          {f.name && <h3>{f.name}</h3>}
          <Tex tex={f.tex} />
          <div className="fx-row">
            <button type="button" onClick={() => setEdit(f)}>Edit</button>
            <button type="button" onClick={async () => { if (await askDelete('Delete this formula?', 'This formula')) change(l, l.formulas.filter(x => x.id !== f.id)); }}>Delete</button>
          </div>
        </article>))}
      </details>)}
    </div>}
  </section>;
}
