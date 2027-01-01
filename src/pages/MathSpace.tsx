import Chevron from '../components/Chevron';
import { askDelete } from '../lib/confirm';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Board, { type Eraser, type Tool } from '../math/Board';
import Calculator from '../math/Calculator';
import { clearCards, layout } from '../math/card';
import Maker from '../math/MakerDialog';
import { dismiss, retry, useMaker } from '../math/maker';
import Icon from '../math/icons';
import { drawPage } from '../math/draw';
import { PAPERS } from '../math/paper';
import { exportPdf, exportPng, forgetImage, image, importPdf, loadPhotos, photoPage, exportSvg, type PaperOut, download } from '../math/files';
import StorageAsk from '../math/StorageAsk';
import Crop from '../math/Crop';
import Formulas from '../math/Formulas';
import { asBackground, assets, cropPhoto, extent, newNote, newPage, nextPaper, resizePhoto, uid, unused, type Item, type Note, type Page, type Photo, type Problem, type Paper, type ShapeKind } from '../math/model';
import { deleteAsset, deleteNote, listNotes, saveNote } from '../math/store';
import { makeBackupFile, noteSize, readBackup, saveCopy, SYNC_LIMIT } from '../math/backup';
import '../styles/math.css';

const tools: [Tool, string][] = [['pen', 'Pen'], ['hi', 'Highlighter'], ['eraser', 'Eraser'], ['lasso', 'Lasso'], ['text', 'Text'], ['shape', 'Shape'], ['hand', 'Move']];
const shapes: ShapeKind[] = ['line', 'rect', 'ellipse', 'triangle'];
const papers: Paper[] = PAPERS;
const colors = ['#1e1b2e', '#1d63b8', '#d0312d', '#0f766e', '#f5b700'];
const pref = (key: string) => { try { return localStorage.getItem('juantools-math-' + key); } catch { return null; } };
const remember = (key: string, v: string) => { try { localStorage.setItem('juantools-math-' + key, v); } catch { /* preference only */ } };

// Isang tap = isang hakbang; pindot nang matagal = tuloy-tuloy.
const repeat: Record<'undo' | 'redo', () => boolean> = { undo: () => false, redo: () => false };
function hold(which: 'undo' | 'redo') {
  return {
    onPointerDown: (e: { button: number }) => {
      if (e.button) return;
      let timer = 0;
      const ends = ['pointerup', 'pointercancel', 'blur'];
      const stop = () => { clearTimeout(timer); ends.forEach(t => removeEventListener(t, stop)); };
      ends.forEach(t => addEventListener(t, stop));
      const run = (wait: number) => { if (repeat[which]()) timer = window.setTimeout(() => run(90), wait); else stop(); };
      run(400);
    },
    onClick: (e: { detail: number }) => { if (!e.detail) repeat[which](); }, // keyboard
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    style: { touchAction: 'none' as const },
  };
}

function Thumb({ page }: { page: Page }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [x1, y1, x2, y2] = extent(page), scale = Math.min(120 / (x2 - x1), 220 / (y2 - y1));
  useEffect(() => {
    let live = true;
    void Promise.all([page.bg ? image(page.bg) : undefined, loadPhotos(page)]).then(([bg]) => {
      const c = ref.current?.getContext('2d');
      if (!live || !c) return;
      c.setTransform(scale, 0, 0, scale, -x1 * scale, -y1 * scale);
      drawPage(c, page, bg, [x1, y1, x2, y2]);
    });
    return () => { live = false; };
  }, [page]);
  return <canvas ref={ref} width={Math.round((x2 - x1) * scale)} height={Math.round((y2 - y1) * scale)} />;
}

type Log = { undo: Item[][]; redo: Item[][] };
// Kept while the app stays open: switching notes or leaving the workspace does not lose them.
const logs = new Map<string, Log>();
let trash: { noteId: string; page: Page; at: number }[] = [];
const DOOMED = 'juantools-math-doomed';
const doomedIds = (): string[] => { try { const v = JSON.parse(localStorage.getItem(DOOMED) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const saveDoomed = (ids: string[]) => { try { localStorage.setItem(DOOMED, JSON.stringify(ids)); } catch { /* cleaned up another time */ } };
const doom = (id: string) => saveDoomed(Array.from(new Set([...doomedIds(), id])));

export default function MathSpace() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [note, setNote] = useState<Note>();
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(colors[0]!);
  const [pngBg, setPngBg] = useState<PaperOut>('page');
  const [size, setSize] = useState(() => Math.max(1, Math.min(16, Number(pref('pen-size')) || 3)));
  const [penOpen, setPenOpen] = useState(false);
  const pickSize = (n: number) => { const next = Math.max(1, Math.min(16, n)); setSize(next); remember('pen-size', String(next)); };
  const [shape, setShape] = useState<ShapeKind>('line');
  const [finger, setFinger] = useState(() => pref('finger') !== '0');
  // Natatandaan kung nakatago ang toolbar.
  const [folded, setFolded] = useState(() => pref('folded') === '1');
  const fold = (v: boolean) => { setFolded(v); try { localStorage.setItem('juantools-math-folded', v ? '1' : '0'); } catch { /* walang storage */ } };
  // Keyboard: Ctrl+Z, Ctrl+Y o Ctrl+Shift+Z, at hawak na Space para gumalaw.
  const keys = useRef<{ undo: () => unknown; redo: () => unknown }>({ undo: () => {}, redo: () => {} });
  const held = useRef<Tool | null>(null), current = useRef(tool);
  current.current = tool;
  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.composedPath().some(n => n instanceof HTMLElement && (n.matches('input,textarea,select,math-field,.mw-calc') || n.isContentEditable));
    const down = (e: KeyboardEvent) => {
      if (typing(e) || document.querySelector('dialog[open]')) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) { e.preventDefault(); if (key === 'y' || e.shiftKey) keys.current.redo(); else keys.current.undo(); }
      else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat && current.current !== 'hand') { held.current = current.current; setTool('hand'); } }
    };
    const release = () => { if (held.current) { setTool(held.current); held.current = null; } };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') release(); };
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', release);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', release); };
  }, []);
  const [snapGrid, setSnapGrid] = useState(() => pref('snap-grid') === '1');
  const [texMode, setTexMode] = useState(() => pref('latex') === '1');
  const [panel, setPanel] = useState<'pages' | 'tools' | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [, setTick] = useState(0);
  const [eraser, setEraser] = useState<Eraser>(() => ({ area: pref('eraser-area') !== '0', size: Number(pref('eraser-size')) || 3, hiOnly: false }));
  const [eraserOpen, setEraserOpen] = useState(false);
  const tune = (part: Partial<Eraser>) => {
    const next = { ...eraser, ...part, size: Math.max(1, Math.min(10, part.size ?? eraser.size)) };
    setEraser(next); remember('eraser-area', next.area ? '1' : '0'); remember('eraser-size', String(next.size));
  };
  const [calc, setCalc] = useState(false);
  const foot = useRef<HTMLElement>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 3000); return () => clearTimeout(t); }, [notice]);
  // After a restart nothing can be restored any more, so leftover backgrounds are removed.
  useEffect(() => { void sweep(); }, []);
  const pending = useRef<Note | null>(null), timer = useRef(0), swipe = useRef(0);

  // Run only after a save. Backgrounds of pages that can still be restored are kept.
  const sweep = async () => {
    // Pictures that Undo, Redo or Restore can still bring back are kept.
    const undoable = [...logs.values()].flatMap(l => [...l.undo, ...l.redo].flat());
    const keep = new Set([...trash.flatMap(t => assets(t.page)), ...undoable.flatMap(i => (i.t === 'photo' ? [i.id] : []))]);
    const ids = doomedIds().filter(id => !keep.has(id));
    if (!ids.length) return;
    try {
      const all = await listNotes();
      for (const id of unused(ids, pending.current ? [...all, pending.current] : all)) { await deleteAsset(id); forgetImage(id); }
      saveDoomed(doomedIds().filter(id => !ids.includes(id)));
    } catch { /* tried again after the next save */ }
  };
  const flush = async () => {
    clearTimeout(timer.current);
    const n = pending.current;
    if (!n) return;
    try {
      await saveNote(n);
      if (pending.current === n) { pending.current = null; setStatus('Saved'); }
      setError(e => (e.startsWith('Not saved') ? '' : e));
      await sweep();
    } catch { setStatus('Not saved'); setError('Not saved: storage is full or blocked. Keep this page open and export your work.'); }
  };
  const update = (next: Note) => {
    const n = { ...next, updated: Date.now() };
    setNote(n); setNotes(all => all.map(x => (x.id === n.id ? n : x)));
    pending.current = n; setStatus('Saving…');
    clearTimeout(timer.current); timer.current = window.setTimeout(flush, 500);
  };
  const open = async (n: Note) => { await flush(); setNote(n); setIndex(0); setPanel(null); setStatus(''); };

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

  useEffect(() => {
    const el = foot.current;
    if (!el) return;
    const root = document.documentElement, watch = new ResizeObserver(() => root.style.setProperty('--mw-foot', el.offsetHeight + 'px'));
    watch.observe(el);
    return () => { watch.disconnect(); root.style.removeProperty('--mw-foot'); };
  }, [!note]);

  const [making, setMaking] = useState(false);
  const [formulas, setFormulas] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [picked, setPicked] = useState<{ page: string; k: number } | null>(null);
  const { job } = useMaker();
  const placing = useRef(false);
  const latest = useRef({ note, notes });
  latest.current = { note, notes };
  // Puts newly received problems on their own pages, three per page, without touching other work.
  const place = async () => {
    const mine = job;
    if (!mine || placing.current || mine.placed >= mine.got.length || !latest.current.notes.length) return;
    placing.current = true;
    try {
    await document.fonts.ready; // also leaves React's commit, where cards cannot be measured
    const fresh = mine.got.slice(mine.placed);
    const cards: Problem[] = fresh.map(p => ({ t: 'problem', color: '#1e1b2e', size: 0, pts: [24, 24], w: 600, h: 0, open: false, ...p }));
    cards.forEach(c => layout(c));
    await document.fonts.ready;
    clearCards();
    // Read the note only now, so strokes drawn while waiting are kept.
    const target = latest.current.note?.id === mine.noteId ? latest.current.note : latest.current.notes.find(n => n.id === mine.noteId);
    if (target) {
      const pages = [...target.pages];
      for (const card of cards) {
        let k = pages.findIndex(p => p.id === mine.pages[mine.pages.length - 1]);
        if (k < 0 || mine.slots >= 3) {
          const only = !mine.pages.length && pages.length === 1 && !pages[0]!.items.length && !pages[0]!.bg;
          if (!only) pages.push(newPage(nextPaper(pages[0]!)));
          k = pages.length - 1; mine.pages.push(pages[k]!.id); mine.slots = 0;
        }
        const old = pages[k]!, log = logs.get(old.id) ?? { undo: [], redo: [] };
        logs.set(old.id, log);
        log.undo.push(old.items); log.redo = [];
        pages[k] = { ...old, items: [...old.items, { ...card, h: layout(card).h, pts: [24, 24 + mine.slots * 368] }] };
        mine.slots++;
      }
      const next = { ...target, pages, updated: Date.now() };
      latest.current = { note: latest.current.note?.id === next.id ? next : latest.current.note, notes: latest.current.notes.map(n => (n.id === next.id ? next : n)) };
      setNotes(all => all.map(n => (n.id === next.id ? next : n)));
      setNote(cur => (cur?.id === next.id ? next : cur));
      if (pending.current && pending.current.id !== next.id) await flush();
      pending.current = next; await flush();
    }
    mine.placed += fresh.length;
    } finally { placing.current = false; }
    setTick(t => t + 1);
  };
  useEffect(() => { void place(); });

  if (!note) return <div className="spinner page" role="status" aria-label="Loading" />;
  const page = note.pages[Math.min(index, note.pages.length - 1)]!;
  const log = logs.get(page.id) ?? { undo: [], redo: [] };
  logs.set(page.id, log);
  const setPages = (pages: Page[]) => update({ ...note, pages });
  const setItems = (items: Item[]) => setPages(note.pages.map(p => (p.id === page.id ? { ...p, items } : p)));
  // `via` is the original stroke of an auto-shape: one Undo brings it back.
  const chosen = picked?.page === page.id ? page.items[picked.k] : undefined;
  const card = chosen?.t === 'problem' ? chosen : undefined;
  const photo = chosen?.t === 'photo' ? chosen : undefined;
  // Keeps a changed photo on the paper.
  const setPhoto = (next: Photo) => {
    const [x1, y1, x2, y2] = extent(page);
    const fixed: Photo = { ...next, pts: [Math.max(x1, Math.min(next.pts[0]!, x2 - next.w)), Math.max(y1, Math.min(next.pts[1]!, y2 - next.h))] };
    change(page.items.map((x, j) => (j === picked!.k ? fixed : x)));
  };
  const resize = () => {
    if (!card || !picked) return;
    const [x1, y1, x2, y2] = extent(page), w = card.w > 560 ? 520 : 752, h = layout({ ...card, w }).h;
    const next: Problem = { ...card, w, h, pts: [Math.max(x1, Math.min(card.pts[0]!, x2 - w)), Math.max(y1, Math.min(card.pts[1]!, y2 - h))] };
    change(page.items.map((x, j) => (j === picked.k ? next : x)));
  };
  // Moving between pages is reversed with the other button, so both pages' Undo history follows the card.
  const send = (dir: -1 | 1) => {
    if (!card || !picked) return;
    const at = index + dir;
    if (at < 0) return;
    const pages = [...note.pages];
    if (at >= pages.length) pages.push(newPage(nextPaper(page)));
    const to = pages[at]!, [, , x2, y2] = extent(to);
    const below = Math.max(0, ...to.items.map(x => (x.t === 'problem' ? x.pts[1]! + x.h + 24 : 0)));
    const overlaps = to.items.some(x => x.t === 'problem' && card.pts[1]! < x.pts[1]! + x.h && card.pts[1]! + card.h > x.pts[1]!);
    const y = overlaps && below + card.h <= y2 ? below : card.pts[1]!;
    const moved: Problem = { ...card, pts: [Math.min(card.pts[0]!, x2 - card.w), Math.min(y, y2 - card.h)] };
    const same = (x: Item) => x.t === 'problem' && x.n === card.n && x.q === card.q;
    for (const list of Object.values(logs.get(page.id) ?? {}) as Item[][][]) list.forEach((s, j) => { list[j] = s.filter(x => !same(x)); });
    for (const list of Object.values(logs.get(to.id) ?? {}) as Item[][][]) list.forEach((s, j) => { list[j] = [...s.filter(x => !same(x)), moved]; });
    pages[index] = { ...page, items: page.items.filter((_, j) => j !== picked.k) };
    pages[at] = { ...to, items: [...to.items, moved] };
    setPages(pages); setIndex(at); setPicked({ page: to.id, k: to.items.length });
  };
  const deleted = [...trash].reverse().find(t => t.noteId === note.id);
  const restore = () => {
    if (!deleted) return;
    trash = trash.filter(t => t !== deleted);
    const at = Math.min(deleted.at, note.pages.length);
    setPages([...note.pages.slice(0, at), deleted.page, ...note.pages.slice(at)]);
    setIndex(at); void flush();
  };
  const change = (items: Item[], via?: Item[]) => { for (const i of page.items) if (i.t === 'photo' && !items.some(x => x.t === 'photo' && x.id === i.id)) doom(i.id); log.undo.push(page.items); if (via) log.undo.push(via); log.undo.splice(0, log.undo.length - 100); log.redo = []; setItems(items); setTick(t => t + 1); };
  const undo = () => { const items = log.undo.pop(); if (items) { log.redo.push(page.items); setItems(items); } return !!items; };
  const redo = () => { const items = log.redo.pop(); if (items) { log.undo.push(page.items); setItems(items); } return !!items; };
  keys.current = { undo, redo };
  repeat.undo = undo; repeat.redo = redo;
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
  // Adds the photo page after the current one, even if more was drawn while the photo was loading.
  const addPhoto = (file: File) => run('Adding photo', async () => {
    const noteId = note.id, after = page.id;
    const made = await photoPage(file);
    const target = latest.current.note?.id === noteId ? latest.current.note : latest.current.notes.find(n => n.id === noteId);
    if (!target) { assets(made).forEach(doom); return; }
    const at = target.pages.findIndex(p => p.id === after) + 1 || target.pages.length;
    const next = { ...target, pages: [...target.pages.slice(0, at), made, ...target.pages.slice(at)], updated: Date.now() };
    if (latest.current.note?.id === noteId) { update(next); setIndex(at); }
    else { await saveNote(next); setNotes(all => all.map(n => (n.id === noteId ? next : n))); }
  });
  const removeNote = async () => {
    if (!(await askDelete('Delete this note?', note.name, 'Delete', 'All its pages will be deleted too.'))) return;
    clearTimeout(timer.current); pending.current = null;
    try {
      await deleteNote(note.id);
      for (const p of note.pages) { assets(p).forEach(doom); logs.delete(p.id); }
      trash = trash.filter(t => t.noteId !== note.id);
      await sweep();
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
      onClick={() => setPanel(side)}></button>
  );

  return createPortal(
    <div className="mw">
      <header>
        <a href="#home" className="nav-btn" aria-label="Back to Home"><Chevron /></a>
        <b>{note.name}</b>
        <small role="status">{busy || status}</small>
        <button type="button" aria-label="Calculator" aria-pressed={calc} onClick={() => setCalc(!calc)}><Icon name="calc" /></button>
        <button type="button" aria-label="Pages" onClick={() => setPanel('pages')}><Icon name="pages" />{Math.min(index, note.pages.length - 1) + 1}/{note.pages.length}</button>
        <button type="button" aria-label="Tools" onClick={() => setPanel('tools')}><Icon name="more" /></button>
      </header>
      {error && <p className="mw-error" role="alert">{error}<button type="button" onClick={() => setError('')}>OK</button></p>}
      {job && <div className="mw-error mw-job" role={job.error ? 'alert' : 'status'}>
        <span>{job.busy || job.error || `${job.got.length} problems added.`}</span>
        {!job.busy && job.error && <button type="button" onClick={retry}>Retry</button>}
        {job.noteId === note.id && note.pages.some(p => p.id === job.pages[0]) && <button type="button" onClick={() => setIndex(note.pages.findIndex(p => p.id === job.pages[0]))}>View</button>}
        {!job.busy && <button type="button" onClick={dismiss}>OK</button>}
      </div>}
      <main>
        {notice && <div className="mw-notice" role="status">{notice}</div>}
        <StorageAsk />
        <Board page={page} eraser={eraser} onStart={() => { setEraserOpen(false); setPenOpen(false); setPicked(null); }} onNotice={setNotice} onCard={k => setPicked({ page: page.id, k })} tool={tool} color={color} size={size} shape={shape} finger={finger} snapGrid={snapGrid} texMode={texMode} onGauge={(which, r) => setPages(note.pages.map(p => (p.id === page.id ? { ...p, [which]: r } : p)))} onChange={change}
          onPen={() => { if (pref('finger') === null) { setFinger(false); remember('finger', '0'); } }} />
        {edge('pages')}{edge('tools')}
        {(tool === 'pen' || tool === 'hi') && penOpen && <section className="mw-eraser" aria-label="Pen size settings">
          <header><b>{tool === 'pen' ? 'Pen size' : 'Highlighter size'}</b><button type="button" aria-label="Close pen settings" onClick={() => setPenOpen(false)}>×</button></header>
          <div className="mw-slider">
            <button type="button" aria-label="Thinner pen" disabled={size === 1} onClick={() => pickSize(size - 1)}>−</button>
            <input type="range" min={1} max={16} aria-label="Pen size" value={size} onChange={e => pickSize(Number(e.target.value))} />
            <output>{size}</output>
            <button type="button" aria-label="Thicker pen" disabled={size === 16} onClick={() => pickSize(size + 1)}>+</button>
          </div>
          <p className="mw-nib"><span style={{ width: tool === 'hi' ? '70%' : size, height: tool === 'hi' ? size * 5 * 0.6 : size, background: color, opacity: tool === 'hi' ? 0.35 : 1 }} /></p>
        </section>}
        {tool === 'eraser' && eraserOpen && <section className="mw-eraser" aria-label="Eraser settings">
          <header><b>Eraser</b><button type="button" aria-label="Close eraser settings" onClick={() => setEraserOpen(false)}>×</button></header>
          <label><input type="radio" name="eraser" checked={!eraser.area} onChange={() => tune({ area: false })} /> Stroke eraser</label>
          <label><input type="radio" name="eraser" checked={eraser.area} onChange={() => tune({ area: true })} /> Area eraser</label>
          <div className="mw-slider">
            <button type="button" aria-label="Smaller eraser" disabled={eraser.size === 1} onClick={() => tune({ size: eraser.size - 1 })}>−</button>
            <input type="range" min={1} max={10} aria-label="Eraser size" value={eraser.size} onChange={e => tune({ size: Number(e.target.value) })} />
            <output>{eraser.size}</output>
            <button type="button" aria-label="Bigger eraser" disabled={eraser.size === 10} onClick={() => tune({ size: eraser.size + 1 })}>+</button>
          </div>
          <label className="mw-switch">Erase highlighter only<input type="checkbox" role="switch" checked={eraser.hiOnly} onChange={e => tune({ hiOnly: e.target.checked })} /></label>
          <button type="button" onClick={async () => {
            const rest = page.items.filter(i => (eraser.hiOnly ? !(i.t === 'stroke' && i.hi) : i.t === 'problem' || i.t === 'photo'));
            if (rest.length !== page.items.length && (await askDelete('Erase this page?', eraser.hiOnly ? 'All highlighter' : 'All handwriting', 'Erase', 'You can undo this.'))) change(rest);
            setEraserOpen(false);
          }}>{eraser.hiOnly ? 'Erase all highlighter' : 'Erase all handwriting'}</button>
        </section>}
        {card && <div className="mw-cardbar" role="group" aria-label={`Problem ${card.n} options`}>
          <button type="button" disabled={index === 0} onClick={() => send(-1)}>Previous page</button>
          <button type="button" onClick={() => send(1)}>Next page</button>
          <button type="button" onClick={resize}>{card.w > 560 ? 'Narrower' : 'Wider'}</button>
          <button type="button" aria-label="Close card options" onClick={() => setPicked(null)}>×</button>
        </div>}
        {photo && <div className="mw-cardbar" role="group" aria-label="Photo options">
          <button type="button" onClick={() => setCropping(true)}>Crop</button>
          <button type="button" onClick={() => { change(page.items.map((x, j) => (j === picked!.k ? asBackground(photo) : x))); setPicked(null); setTool('pen'); setNotice('Photo is now the background. Undo, or the ⋮ menu, brings it back.'); }}>Background</button>
          <button type="button" aria-label="Smaller photo" onClick={() => setPhoto(resizePhoto(photo, photo.w / 1.2))}>Smaller</button>
          <button type="button" aria-label="Bigger photo" onClick={() => setPhoto(resizePhoto(photo, Math.min(752, photo.w * 1.2, 1074 * photo.w / photo.h)))}>Bigger</button>
          <button type="button" onClick={async () => { if (await askDelete('Delete this item?', 'This item', 'Delete', 'You can undo this.')) { change(page.items.filter((_, j) => j !== picked!.k)); setPicked(null); } }}>Delete</button>
          <button type="button" aria-label="Close photo options" onClick={() => setPicked(null)}>×</button>
        </div>}
        {calc && <Calculator onClose={() => setCalc(false)} />}
      </main>
      <footer ref={foot} className={folded ? 'folded' : ''}>
        <button type="button" className="mw-fold" aria-expanded={!folded} aria-label={folded ? 'Show toolbar' : 'Hide toolbar'} onClick={() => fold(!folded)}>{folded ? 'Show toolbar' : 'Hide toolbar'}</button>
        {['pen', 'hi', 'text', 'shape'].includes(tool) && <div className="mw-options">
          {tool === 'shape' && shapes.map(k => <button type="button" key={k} aria-label={k} aria-pressed={shape === k} onClick={() => setShape(k)}><Icon name={k} /></button>)}
          {colors.map(c => <button type="button" key={c} className="mw-dot" aria-label={'Color ' + c} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)} />)}
          <input type="color" className="mw-dot" aria-label="Custom color" value={color} onChange={e => setColor(e.target.value)} />
          <span className="mw-gap" />
          {[2, 3, 6].map(n => <button type="button" key={n} className="mw-size" aria-label={`Size ${n}`} aria-pressed={size === n} onClick={() => pickSize(n)}><span style={{ width: n + 4, height: n + 4 }} /></button>)}
        </div>}
        <div className="mw-tools">
          {tools.map(([t, name]) => <button type="button" key={t} aria-label={name} title={name} aria-pressed={tool === t} onClick={() => { setTool(t); setEraserOpen(t === 'eraser' && !(tool === 'eraser' && eraserOpen)); setPenOpen((t === 'pen' || t === 'hi') && tool === t && !penOpen); }}><Icon name={t} /></button>)}
          <span className="mw-gap" />
          <button type="button" aria-label="Undo" disabled={!log.undo.length} {...hold('undo')}><Icon name="undo" /></button>
          <button type="button" aria-label="Redo" disabled={!log.redo.length} {...hold('redo')}><Icon name="redo" /></button>
        </div>
      </footer>

      {cropping && photo && <Crop photo={photo} onClose={() => setCropping(false)} onDone={(crop, ratio) => { setPhoto(cropPhoto(photo, crop, ratio)); setCropping(false); }} />}
      {formulas && <Formulas onClose={() => setFormulas(false)} />}
      {making && <Maker noteId={note.id} onClose={() => setMaking(false)} />}
      {panel && <div className="mw-shade" onClick={() => setPanel(null)} />}
      {panel === 'pages' && <nav className="mw-panel left" aria-label="Pages">
        <h2>Pages</h2>
        {note.pages.map((p, i) => <div key={p.id} className={p.id === page.id ? 'mw-page on' : 'mw-page'}>
          <button type="button" aria-label={`Open page ${i + 1}`} onClick={() => { setIndex(i); setPanel(null); }}><Thumb page={p} /></button>
          <div>
            <b>{i + 1}</b>
            <button type="button" aria-label="Move up" disabled={!i} onClick={() => shift(i, -1)}><Icon name="up" /></button>
            <button type="button" aria-label="Move down" disabled={i === note.pages.length - 1} onClick={() => shift(i, 1)}><Icon name="down" /></button>
            <button type="button" aria-label="Duplicate page" onClick={() => { setPages([...note.pages.slice(0, i + 1), { ...p, id: uid() }, ...note.pages.slice(i + 1)]); setIndex(i + 1); }}><Icon name="copy" /></button>
            <button type="button" aria-label="Delete page" disabled={note.pages.length === 1} onClick={async () => { if (await askDelete('Delete this page?', `Page ${i + 1}`, 'Delete', '')) { assets(p).forEach(doom); trash = [...trash, { noteId: note.id, page: p, at: i }].slice(-20); setPages(note.pages.filter(x => x.id !== p.id)); setIndex(Math.max(0, i - 1)); void flush(); } }}><Icon name="trash" /></button>
          </div>
        </div>)}
        {deleted && <button type="button" onClick={restore}>Restore deleted page</button>}
          <button type="button" className="main" onClick={() => { setPages([...note.pages, newPage(nextPaper(page))]); setIndex(note.pages.length); setPanel(null); }}>+ Add page</button>
      </nav>}
      {panel === 'tools' && <nav className="mw-panel right" aria-label="Tools">
        <h2>Paper</h2>
        <label><input type="checkbox" checked={!!page.infinite} disabled={!!page.bg} onChange={e => setPages(note.pages.map(p => (p.id === page.id ? { ...p, infinite: e.target.checked } : p)))} /> Infinite page</label>
        <div className="mw-seg" role="group" aria-label="Paper color">{(["white", "black"] as const).map(k => <button type="button" key={k} aria-pressed={(page.color ?? "white") === k} disabled={!!page.bg} onClick={() => { setPages(note.pages.map(p => (p.id === page.id ? { ...p, color: k } : p))); if (k === "black" && color === colors[0]) setColor("#ffffff"); if (k === "white" && color === "#ffffff") setColor(colors[0]!); }}>{k === "white" ? "White" : "Black"}</button>)}</div>
        <div className="mw-seg grid" role="group" aria-label="Paper style">{papers.map(k => <button type="button" key={k} aria-pressed={page.paper === k} disabled={!!page.bg} onClick={() => setPages(note.pages.map(p => (p.id === page.id ? { ...p, paper: k } : p)))}>{k[0]!.toUpperCase() + k.slice(1)}</button>)}</div>
        <label><input type="checkbox" checked={finger} onChange={e => { setFinger(e.target.checked); remember('finger', e.target.checked ? '1' : '0'); }} /> Draw with finger</label>
        <label><input type="checkbox" checked={texMode} onChange={e => { setTexMode(e.target.checked); remember('latex', e.target.checked ? '1' : '0'); }} /> LaTeX text ($…$, on screen only)</label>
        <label><input type="checkbox" checked={snapGrid} onChange={e => { setSnapGrid(e.target.checked); remember('snap-grid', e.target.checked ? '1' : '0'); }} /> Snap to grid</label>
        <label><input type="checkbox" checked={!!page.ruler} disabled={!!page.bg} onChange={e => setPages(note.pages.map(p => (p.id === page.id ? { ...p, ruler: e.target.checked ? { x: 60, y: 120, angle: 0, len: 400 } : undefined } : p)))} /> Show ruler</label>
        <label><input type="checkbox" checked={!!page.protractor} disabled={!!page.bg} onChange={e => setPages(note.pages.map(p => (p.id === page.id ? { ...p, protractor: e.target.checked ? { x: 120, y: 320, angle: 0, len: 180 } : undefined } : p)))} /> Show protractor</label>
        <label><input type="checkbox" checked={!!page.compass} disabled={!!page.bg} onChange={e => setPages(note.pages.map(p => (p.id === page.id ? { ...p, compass: e.target.checked ? { x: 480, y: 320, angle: 0, len: 120 } : undefined } : p)))} /> Show compass</label>
        <button type="button" onClick={() => { setPanel(null); setFormulas(true); }}>Formulas</button>
        {page.items.some(i => i.t === 'photo' && i.locked) && <button type="button" onClick={() => {
          // Back to a movable photo, a little smaller so its title bar is on the page.
          change(page.items.map(i => (i.t === 'photo' && i.locked ? { ...resizePhoto(i, 752), pts: [24, 16], locked: false } : i))); setPanel(null);
        }}>Unlock background photo</button>}
        <h2>Files</h2>
        <label className="mw-file">Insert photo<input type="file" accept="image/*" disabled={!!busy} onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ''; setPanel(null);
          if (file) void addPhoto(file);
        }} /></label>
        <label className="mw-file">Open backup (.juantools)<input type="file" accept=".juantools,application/json" disabled={!!busy} onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ''; setPanel(null);
          if (file) void run('Opening backup', async () => {
            const n = await saveCopy(readBackup(await file.text()));
            await saveNote(n); setNotes(all => [n, ...all]); await open(n);
          });
        }} /></label>
        <button type="button" disabled={!!busy} onClick={() => run('Saving backup', async () => { download(new Blob([await makeBackupFile(note)], { type: 'application/json' }), `${note.name}.juantools`); })}>Save backup (.juantools)</button>
        <p className={`mw-size${noteSize(note).warn ? ' warn' : ''}`} role="status">Note size: {Math.round(noteSize(note).chars / 1000)} KB of {SYNC_LIMIT / 1_000_000} MB{noteSize(note).over ? '. Over the sync limit: it stays on this phone but will not sync to the cloud. Split it into a new note.' : noteSize(note).warn ? '. Close to the sync limit: split the note soon.' : ''}</p>
        <button type="button" disabled={!!job?.busy} onClick={() => { setPanel(null); setMaking(true); }}>Make problems (AI)</button>
        <label className="mw-file">Write on a PDF<input type="file" accept="application/pdf" disabled={!!busy} onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ''; setPanel(null);
          if (file) void run('Opening PDF', async () => {
            const n = { ...newNote(file.name.replace(/\.pdf$/i, '')), pages: await importPdf(file, setBusy) };
            await saveNote(n); setNotes(all => [n, ...all]); await open(n);
          });
        }} /></label>
        <div className="mw-seg grid" role="group" aria-label="PNG background">{(["page", "white", "black", "transparent"] as const).map(k => <button type="button" key={k} aria-pressed={pngBg === k} onClick={() => setPngBg(k)}>{k[0]!.toUpperCase() + k.slice(1)}</button>)}</div>
        <button type="button" disabled={!!busy} onClick={() => run('Exporting', () => exportPng(page, `${note.name} page ${index + 1}`, pngBg))}>Save page as PNG</button>
        <button type="button" disabled={!!busy} onClick={() => run('Exporting', () => exportSvg(page, `${note.name} page ${index + 1}`))}>Save page as SVG</button>
        <button type="button" disabled={!!busy} onClick={() => run('Exporting', () => exportPdf(note))}>Save all as PDF</button>
        <h2>Notes</h2>
        <div className="mw-list">{notes.map(n => <button type="button" key={n.id} aria-pressed={n.id === note.id} onClick={() => void open(n)}>{n.name}</button>)}</div>
        <button type="button" onClick={async () => { await flush(); const n = newNote(`Math notes ${notes.length + 1}`); setNotes([n, ...notes]); update(n); setIndex(0); setPanel(null); }}>New note</button>
        <button type="button" onClick={() => { const name = prompt('Note name', note.name)?.trim(); if (name) update({ ...note, name }); }}>Rename</button>
        <button type="button" onClick={removeNote}>Delete note</button>
      </nav>}
    </div>, document.body);
}
