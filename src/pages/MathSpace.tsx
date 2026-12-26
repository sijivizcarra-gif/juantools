import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Board, { type Tool } from '../math/Board';
import { drawPage } from '../math/draw';
import { exportPdf, exportPng, image, importPdf } from '../math/files';
import { newNote, newPage, uid, type Item, type Note, type Page, type Paper, type ShapeKind } from '../math/model';
import { deleteAsset, deleteNote, listNotes, saveNote } from '../math/store';
import '../styles/math.css';

const tools: [Tool, string, string][] = [['pen', '✏️', 'Pen'], ['hi', '🖍️', 'Highlight'], ['eraser', '🧽', 'Eraser'], ['lasso', '➰', 'Lasso'], ['text', '🔤', 'Text'], ['shape', '🔷', 'Shape'], ['hand', '✋', 'Move']];
const colors = ['#1e1b2e', '#1d63b8', '#d0312d', '#0f766e', '#f5b700'];
const pref = (key: string) => { try { return localStorage.getItem('juantools-math-' + key); } catch { return null; } };
const remember = (key: string, v: string) => { try { localStorage.setItem('juantools-math-' + key, v); } catch { /* preference only */ } };

function Thumb({ page }: { page: Page }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    void (page.bg ? image(page.bg) : Promise.resolve(undefined)).then(bg => {
      const c = ref.current?.getContext('2d');
      if (!live || !c) return;
      c.setTransform(120 / page.w, 0, 0, 120 / page.w, 0, 0);
      drawPage(c, page, bg);
    });
    return () => { live = false; };
  }, [page]);
  return <canvas ref={ref} width={120} height={Math.round(120 * page.h / page.w)} />;
}

export default function MathSpace() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [note, setNote] = useState<Note>();
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(colors[0]!);
  const [size, setSize] = useState(3);
  const [shape, setShape] = useState<ShapeKind>('line');
  const [finger, setFinger] = useState(() => pref('finger') !== '0');
  const [panel, setPanel] = useState<'pages' | 'tools' | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [, setTick] = useState(0);
  const history = useRef(new Map<string, { undo: Item[][]; redo: Item[][] }>());
  const pending = useRef<Note | null>(null), timer = useRef(0), swipe = useRef(0);

  const flush = async () => {
    clearTimeout(timer.current);
    const n = pending.current;
    if (!n) return;
    try {
      await saveNote(n);
      if (pending.current === n) { pending.current = null; setStatus('Saved'); }
      setError(e => (e.startsWith('Not saved') ? '' : e));
    } catch { setStatus('Not saved'); setError('Not saved: storage is full or blocked. Keep this page open and export your work.'); }
  };
  const update = (next: Note) => {
    const n = { ...next, updated: Date.now() };
    setNote(n); setNotes(all => all.map(x => (x.id === n.id ? n : x)));
    pending.current = n; setStatus('Saving…');
    clearTimeout(timer.current); timer.current = window.setTimeout(flush, 500);
  };
  const open = async (n: Note) => { await flush(); setNote(n); setIndex(0); setPanel(null); history.current.clear(); setStatus(''); };

  useEffect(() => {
    let live = true;
    listNotes().catch(() => { setError('Saved notes could not be opened. New work may not be saved.'); return [] as Note[]; }).then(all => {
      if (!live) return;
      all.sort((a, b) => b.updated - a.updated);
      if (!all.length) { const n = newNote('Math notes'); all = [n]; pending.current = n; void flush(); }
      setNotes(all); setNote(all[0]);
    });
    const leave = () => { void flush(); };
    addEventListener('pagehide', leave); document.addEventListener('visibilitychange', leave);
    document.documentElement.classList.add('mw-open');
    return () => {
      live = false; leave();
      removeEventListener('pagehide', leave); document.removeEventListener('visibilitychange', leave);
      document.documentElement.classList.remove('mw-open');
    };
  }, []);

  if (!note) return <div className="spinner page" role="status" aria-label="Loading" />;
  const page = note.pages[Math.min(index, note.pages.length - 1)]!;
  const log = history.current.get(page.id) ?? { undo: [], redo: [] };
  history.current.set(page.id, log);
  const setPages = (pages: Page[]) => update({ ...note, pages });
  const setItems = (items: Item[]) => setPages(note.pages.map(p => (p.id === page.id ? { ...p, items } : p)));
  const change = (items: Item[]) => { log.undo.push(page.items); if (log.undo.length > 100) log.undo.shift(); log.redo = []; setItems(items); setTick(t => t + 1); };
  const undo = () => { const items = log.undo.pop(); if (items) { log.redo.push(page.items); setItems(items); } };
  const redo = () => { const items = log.redo.pop(); if (items) { log.undo.push(page.items); setItems(items); } };
  const shift = (i: number, by: number) => {
    const pages = [...note.pages];
    [pages[i], pages[i + by]] = [pages[i + by]!, pages[i]!];
    setPages(pages); setIndex(i + by);
  };
  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setError('');
    try { await job(); } catch (e) { setError(e instanceof Error && e.message ? e.message : 'Something went wrong. Your notes are safe.'); }
    setBusy('');
  };
  const removeNote = async () => {
    if (!confirm(`Delete “${note.name}” and all its pages?`)) return;
    clearTimeout(timer.current); pending.current = null;
    try {
      await deleteNote(note.id);
      for (const p of note.pages) if (p.bg) await deleteAsset(p.bg);
    } catch { setError('Could not delete the note.'); return; }
    const rest = notes.filter(n => n.id !== note.id);
    if (!rest.length) { const n = newNote('Math notes'); setNotes([n]); update(n); setIndex(0); return; }
    setNotes(rest); void open(rest[0]!);
  };
  // Swipe from a small edge tab, so it never clashes with drawing.
  const edge = (side: 'pages' | 'tools') => (
    <button type="button" className={'mw-edge ' + side} aria-label={side === 'pages' ? 'Show pages' : 'Show tools'}
      onPointerDown={e => { swipe.current = e.clientX; }}
      onPointerMove={e => { if (e.buttons && Math.abs(e.clientX - swipe.current) > 24) setPanel(side); }}
      onClick={() => setPanel(side)}>{side === 'pages' ? '›' : '‹'}</button>
  );

  return createPortal(
    <div className="mw">
      <header>
        <a href="#home" aria-label="Back to Home">←</a>
        <b>{note.name}</b>
        <small role="status">{busy || status}</small>
        <button type="button" aria-label="Undo" disabled={!log.undo.length} onClick={undo}>↶</button>
        <button type="button" aria-label="Redo" disabled={!log.redo.length} onClick={redo}>↷</button>
        <button type="button" onClick={() => setPanel('pages')}>{Math.min(index, note.pages.length - 1) + 1} / {note.pages.length}</button>
        <button type="button" aria-label="Tools" onClick={() => setPanel('tools')}>☰</button>
      </header>
      {error && <p className="mw-error" role="alert">{error}<button type="button" onClick={() => setError('')}>OK</button></p>}
      <main>
        <Board page={page} tool={tool} color={color} size={size} shape={shape} finger={finger} onChange={change}
          onPen={() => { if (pref('finger') === null) { setFinger(false); remember('finger', '0'); } }} />
        {edge('pages')}{edge('tools')}
      </main>
      <footer>
        <div>{tools.map(([t, icon, name]) => <button type="button" key={t} aria-pressed={tool === t} onClick={() => setTool(t)}><i>{icon}</i>{name}</button>)}</div>
        <div>
          {tool === 'shape' && <select aria-label="Shape" value={shape} onChange={e => setShape(e.target.value as ShapeKind)}><option value="line">Line</option><option value="rect">Rectangle</option><option value="ellipse">Circle / oval</option><option value="triangle">Triangle</option></select>}
          {colors.map(c => <button type="button" key={c} className="mw-dot" aria-label={'Color ' + c} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)} />)}
          <input type="color" aria-label="Custom color" value={color} onChange={e => setColor(e.target.value)} />
          <select aria-label="Size" value={size} onChange={e => setSize(Number(e.target.value))}><option value={2}>Thin</option><option value={3}>Medium</option><option value={6}>Thick</option></select>
        </div>
      </footer>

      {panel && <div className="mw-shade" onClick={() => setPanel(null)} />}
      {panel === 'pages' && <nav className="mw-panel left" aria-label="Pages">
        <h2>Pages</h2>
        {note.pages.map((p, i) => <div key={p.id} className={p.id === page.id ? 'mw-page on' : 'mw-page'}>
          <button type="button" aria-label={`Open page ${i + 1}`} onClick={() => { setIndex(i); setPanel(null); }}><Thumb page={p} /></button>
          <div>
            <b>{i + 1}</b>
            <button type="button" aria-label="Move up" disabled={!i} onClick={() => shift(i, -1)}>↑</button>
            <button type="button" aria-label="Move down" disabled={i === note.pages.length - 1} onClick={() => shift(i, 1)}>↓</button>
            <button type="button" aria-label="Duplicate page" onClick={() => { setPages([...note.pages.slice(0, i + 1), { ...p, id: uid() }, ...note.pages.slice(i + 1)]); setIndex(i + 1); }}>⧉</button>
            <button type="button" aria-label="Delete page" disabled={note.pages.length === 1} onClick={() => { if (confirm(`Delete page ${i + 1}?`)) { setPages(note.pages.filter(x => x.id !== p.id)); setIndex(Math.max(0, i - 1)); } }}>🗑</button>
          </div>
        </div>)}
        <button type="button" className="main" onClick={() => { setPages([...note.pages, newPage(page.bg ? 'blank' : page.paper)]); setIndex(note.pages.length); setPanel(null); }}>+ Add page</button>
      </nav>}
      {panel === 'tools' && <nav className="mw-panel right" aria-label="Tools">
        <h2>Paper</h2>
        <select aria-label="Paper style" value={page.paper} disabled={!!page.bg} onChange={e => setPages(note.pages.map(p => (p.id === page.id ? { ...p, paper: e.target.value as Paper } : p)))}><option value="blank">Blank</option><option value="grid">Grid</option><option value="lined">Lined</option></select>
        <label><input type="checkbox" checked={finger} onChange={e => { setFinger(e.target.checked); remember('finger', e.target.checked ? '1' : '0'); }} /> Draw with finger</label>
        <h2>Files</h2>
        <label className="mw-file">Write on a PDF<input type="file" accept="application/pdf" disabled={!!busy} onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ''; setPanel(null);
          if (file) void run('Opening PDF', async () => {
            const n = { ...newNote(file.name.replace(/\.pdf$/i, '')), pages: await importPdf(file, setBusy) };
            await saveNote(n); setNotes(all => [n, ...all]); await open(n);
          });
        }} /></label>
        <button type="button" disabled={!!busy} onClick={() => run('Exporting', () => exportPng(page, `${note.name} page ${index + 1}`))}>Save page as PNG</button>
        <button type="button" disabled={!!busy} onClick={() => run('Exporting', () => exportPdf(note))}>Save all as PDF</button>
        <h2>Notes</h2>
        <select aria-label="Open note" value={note.id} onChange={e => { const n = notes.find(x => x.id === e.target.value); if (n) void open(n); }}>{notes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select>
        <button type="button" onClick={async () => { await flush(); const n = newNote(`Math notes ${notes.length + 1}`); setNotes([n, ...notes]); update(n); setIndex(0); setPanel(null); }}>New note</button>
        <button type="button" onClick={() => { const name = prompt('Note name', note.name)?.trim(); if (name) update({ ...note, name }); }}>Rename</button>
        <button type="button" onClick={removeNote}>Delete note</button>
      </nav>}
    </div>, document.body);
}
