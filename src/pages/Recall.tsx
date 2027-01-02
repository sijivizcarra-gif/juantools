import Chevron from '../components/Chevron';
import { activity } from '../lib/streak';
import { askDelete } from '../lib/confirm';
import { useEffect, useMemo, useState } from 'react';
import '../styles/recall.css';
import M from '../components/MathText';
import Mascot from '../components/Mascot';
import LoadingPop from '../components/LoadingPop';
import { buildManualPrompt, chunkPages, coverageReport, extractKeyTerms, parsePastedReply, uncoveredPages } from '../lib/manual';
import '../styles/loading.css';
import SubjectForm from '../components/SubjectForm';
import { dueCards, ensureSubject, folderOf, same, textOn, type Folders, type Subject } from '../lib/subjects';
import { urgency } from '../lib/urgency';
import { shownClasses } from '../lib/schedule';
import '../styles/subjects.css';
import { forgetDocument, listDocuments, processDocument, type Doc } from '../lib/documents';
import Progress from '../components/Progress';
import { generate } from '../lib/generate';
import type { Item } from '../../api/generate';
import { buildQuiz, matches, newCard, rate, shuffle, type Card, type Deck, type Question, type QuizType } from '../lib/study';

type Session = { lesson: string; questions: Question[]; picked: Record<string, string>; index: number; end: number; done?: boolean; per?: number; due?: number; late?: string; marks?: Record<string, boolean> };
type Ask = { doc: Doc; mode: 'quiz' | 'cards'; step: 'type' | 'time' };
const load = <T,>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } };
const save = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* walang storage */ } };
const title = (d: Doc) => d.name.replace(/\.[^.]+$/, '');

export default function Recall() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [decks, setDecks] = useState(() => load<Record<string, Deck>>('juantools-decks', {}));
  const [s, setS] = useState(() => load<Session | null>('juantools-study', null));
  const [ask, setAsk] = useState<Ask>();
  const [flash, setFlash] = useState<{ lesson: string; queue: string[]; back: boolean }>();
  const [type, setType] = useState<QuizType>('Multiple');
  const [items, setItems] = useState(10);
  const [minutes, setMinutes] = useState(() => load('juantools-quiz-time', { minutes: 0, per: 0 }).minutes);
  const [per, setPer] = useState(() => load('juantools-quiz-time', { minutes: 0, per: 0 }).per);
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const [manual, setManual] = useState(false);
  const [pasted, setPasted] = useState('');
  const [copied, setCopied] = useState('');
  const [typed, setTyped] = useState('');

  const [subjects, setSubjects] = useState(() => {
    // Isang beses: gawan ng folder ang mga subject na nasa schedule na.
    if (!load('juantools-folders-made', 0)) {
      [...load<{ subject: string }[]>('juantools-classes', []), ...load<{ subject: string }[]>('juantools-exams', [])].forEach(x => ensureSubject(x.subject));
      save('juantools-folders-made', 1);
    }
    return load<Subject[]>('juantools-subjects', []);
  });
  // Para kusang umayos ang mga folder habang lumilipas ang oras.
  const [, setMinute] = useState(0);
  useEffect(() => { const t = setInterval(() => setMinute(n => n + 1), 60_000); return () => clearInterval(t); }, []);
  const [folders, setFolders] = useState(() => load<Folders>('juantools-lesson-folders', {}));
  const [open, setOpen] = useState('');
  const [tab, setTab] = useState<'Lessons' | 'Practice' | 'Progress'>('Lessons');
  const [editing, setEditing] = useState<Subject | 'new'>();
  useEffect(() => save('juantools-subjects', subjects), [subjects]);
  useEffect(() => save('juantools-lesson-folders', folders), [folders]);
  const [progressDone, setDone] = useState(0);
  useEffect(() => { listDocuments().then(setDocs); }, []);
  useEffect(() => save('juantools-decks', decks), [decks]);
  useEffect(() => save('juantools-study', s), [s]);
  useEffect(() => save('juantools-quiz-time', { minutes, per }), [minutes, per]);
  const active = s && !s.done ? s : null;
  useEffect(() => {
    if (!active?.end && !active?.due) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active?.end, active?.due]);

  // Explain: ang estudyante ang nagmamarka ng sarili niyang sagot.
  const correct = (q: Question, v?: string, marks?: Record<string, boolean>) => v !== undefined && (q.points ? !!marks?.[q.id] : q.choices.length ? v === q.a : matches(v, q.a));
  const score = (x: Session) => x.questions.filter(q => correct(q, x.picked[q.id], x.marks)).length;
  const finish = () => {
    activity();
    if (!active) return;
    setS({ ...active, done: true });
    setDecks(d => {
      const deck = d[active.lesson];
      const attempt = { at: Date.now(), score: score(active), total: active.questions.length, seconds: 0 };
      return deck ? { ...d, [active.lesson]: { ...deck, attempts: [...deck.attempts, attempt] } } : d;
    });
  };
  const next = () => {
    if (!active) return;
    const left = active.questions.findIndex(q => !(q.id in active.picked));
    if (left < 0) return finish();
    setNow(Date.now());
    setS({ ...active, index: left, late: undefined, due: active.per ? Date.now() + active.per * 1000 : 0 });
  };
  const answered = active ? active.picked[active.questions[active.index].id] : undefined;
  useEffect(() => {
    setTyped('');
    // identification na mali: hintayin ang Next para mabasa ang tamang sagot
    const now = active?.questions[active.index];
    if (answered === undefined || !now || now.points || (!now.choices.length && !correct(now, answered) && active?.late !== now.id)) return;
    const t = setTimeout(next, 3000);
    return () => clearTimeout(t);
  }, [answered, active?.index]);
  useEffect(() => {
    if (!active) return;
    if (active.end && Date.now() >= active.end) return finish();
    const id = active.questions[active.index].id;
    // ubos ang oras ng item: mali, ipakita ang sagot, tapos next
    if (active.due && Date.now() >= active.due && !(id in active.picked)) setS({ ...active, late: id, picked: { ...active.picked, [id]: '' } });
  }, [now]);

  // Huwag gamitin ang tanong ng ibang file na kapareho ang pangalan.
  const ready = (doc: Doc) => { const d = decks[title(doc)]; return d && (!d.hash || d.hash === doc.hash) ? d.cards.filter(c => c.wrong?.length) : []; };
  // Saan naka-save sa deck at anong klaseng tanong ang hihingin. Ang flashcards ay laging sa cards.
  const slot = ask?.mode !== 'quiz' ? 'cards' : type === 'Identification' ? 'terms' : type === 'Solve' ? 'solve' : type === 'Explain' ? 'explain' : 'cards';
  const kind = ({ cards: 'choice', terms: 'identification', solve: 'solve', explain: 'explain' } as const)[slot];
  const readyFor = (doc: Doc) => { if (slot === 'cards') return ready(doc); const d = decks[title(doc)]; return d && (!d.hash || d.hash === doc.hash) ? d[slot] ?? [] : []; };
  // Copy-paste mode: hati-hating lesson, libre ang paghahati at paghanap ng term.
  const [manualPart, setManualPart] = useState(0);
  const [manualMade, setManualMade] = useState<Item[]>([]);
  const [manualNote, setManualNote] = useState('');
  const [manualDropped, setManualDropped] = useState(0);
  const [allLesson, setAllLesson] = useState(true);
  const chunks = useMemo(() => (manual && ask ? chunkPages(ask.doc.pages, allLesson ? Infinity : 12_000) : []), [manual, ask?.doc, allLesson]);
  const keyTerms = useMemo(() => (manual && ask ? extractKeyTerms(ask.doc) : []), [manual, ask?.doc]);
  useEffect(() => { setManualPart(0); setManualMade([]); setManualNote(''); setManualDropped(0); }, [manual, ask?.doc, slot]);
  const chunk = chunks[manualPart];
  const chunkCount = Math.max(3, Math.ceil(items / (chunks.length || 1)));
  const promptSlot = slot === 'cards' && ask?.mode === 'quiz' ? 'choice' : slot;
  const coverage = chunk ? coverageReport(keyTerms.filter(t => chunk.pages.some(p => p.n === t.page)), manualMade) : { covered: [], missing: [] };
  const missingCore = coverage.missing.filter(t => t.core);
  const goPart = (n: number) => { setManualPart(n); setPasted(''); setCopied(''); setManualNote(''); setError(''); };
  const openCards = (lesson: string, cards: Card[]) => setFlash({ lesson, queue: cards.map(c => c.id), back: false });
  const upload = async (file?: File) => {
    if (!file) return;
    setError(''); setBusy('Reading the lesson');
    try {
      const doc = await processDocument(file, setBusy);
      docs.filter(x => x.hash !== doc.hash && title(x) === title(doc)).forEach(x => forgetDocument(x.hash)); // pinapalitan ang lumang version
      setDocs(d => [doc, ...d.filter(x => x.hash !== doc.hash && title(x) !== title(doc))]);
      if (open) setFolders(f => ({ ...f, [doc.hash]: open }));
      setS(null); setAsk({ doc, mode: 'quiz', step: 'type' });
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not read the file.'); }
    setBusy('');
  };
  const norm = (q: string) => q.toLowerCase().replace(/\s+/g, ' ').trim();
  const toCards = (made: Item[], append = false) => {
    const name = title(ask!.doc), hash = ask!.doc.hash;
    const cards = made.map(x => ({ ...newCard(x.q, x.a), wrong: x.wrong, explanation: x.explanation, page: x.page, statement: x.statement, falseStatement: x.falseStatement, points: x.points, term: x.term, importance: x.importance, topic: x.topic }));
    const old = decks[name]?.hash === hash ? decks[name] : { cards: [], attempts: [], hash };
    // append: nananatili ang dating card at ang progress nito
    const seen = new Set((append ? old[slot] ?? [] : []).map(c => norm(c.q)));
    const merged = append ? [...(old[slot] ?? []), ...cards.filter(c => !seen.has(norm(c.q)) && !!seen.add(norm(c.q)))] : cards;
    setDecks(d => ({ ...d, [name]: { ...(d[name]?.hash === hash ? d[name] : { cards: [], attempts: [], hash }), [slot]: merged } }));
    return merged;
  };
  const start = (cards: Card[], count = items) => {
    const name = title(ask!.doc);
    // Flashcards and quiz use the same count, so both always have exactly 'count' items.
    if (ask!.mode === 'cards') openCards(name, cards.slice(0, count));
    else {
      const questions = buildQuiz(cards, count, 4, type);
      if (!questions.length) return setError('The AI did not return True or False statements. Try again.');
      setNow(Date.now());
      setS({ lesson: name, questions, picked: {}, index: 0, end: (!per || type === 'Explain') && minutes ? Date.now() + minutes * 60_000 : 0, per: type === 'Explain' ? 0 : per, due: per && type !== 'Explain' ? Date.now() + per * 1000 : 0 });
    }
    setAsk(undefined); setManual(false); setPasted(''); setCopied('');
  };
  // The free-limit page takes over, so the quiz dialog closes behind it.
  useEffect(() => {
    const close = () => { setAsk(undefined); setManual(false); setError(''); };
    addEventListener('juantools-limit', close);
    return () => removeEventListener('juantools-limit', close);
  }, []);
  const go = async () => {
    if (!ask) return;
    setError(''); setBusy('Creating questions');
    try {
      const saved = readyFor(ask.doc).filter(c => (ask.mode === 'cards' || type !== 'True/False' || c.statement) && (c.page === undefined || ask.doc.pages.some(p => p.n === c.page))); // may sapat nang naka-save = walang bagong AI request
      if (saved.length >= items) start(saved);
      else {
        const made = await generate(ask.doc, items, 'English', (m, d) => { setBusy(m); setDone(d ?? 0); }, kind, undefined, ask.mode === 'cards' ? 'cards' : 'quiz');
        if (made.length < items) alert(`Only ${made.length} of ${items} questions could be made. The file may be short, or the AI limit was reached.`);
        // Merged, not replaced: older saved cards stay in the deck. Only this run's cards are quizzed.
        const fresh = new Set(made.map(x => norm(x.q)));
        start(toCards(made, true).filter(c => fresh.has(norm(c.q))));
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); }
    setBusy('');
  };
  // Pages na wala pang tanong: ang prompt ay para sa mga page lang na iyon.
  // Mga page na may tanong na sa deck (kahit galing sa dating session).
  const deckItems = (doc: Doc) => {
    const d = decks[title(doc)];
    if (!d || d.hash !== doc.hash) return [];
    return [...d.cards, ...(d.terms ?? []), ...(d.solve ?? []), ...(d.explain ?? [])].map(c => ({ page: c.page ?? 0 }));
  };
  const leftFor = (doc: Doc, extra: { page: number }[] = []) => uncoveredPages(doc.pages, [...extra, ...deckItems(doc)]);
  // Buong lesson (hindi ang sub-set na tinatanong ngayon) ang batayan ng coverage.
  const fullDoc = ask ? docs.find(d => d.hash === ask.doc.hash) ?? ask.doc : undefined;
  const textPages = manual && fullDoc ? fullDoc.pages.filter(p => p.text.trim()) : [];
  const uncovered = manual && fullDoc ? leftFor(fullDoc, manualMade) : [];
  // Ang lesson ay tapos kapag may tanong na ang bawat page na may text.
  const finishedDoc = s?.done ? docs.find(d => title(d) === s.lesson) : undefined;
  const leftPages = finishedDoc ? leftFor(finishedDoc) : [];
  const continueLesson = () => { if (!finishedDoc) return; setS(null); setAsk({ doc: { ...finishedDoc, pages: leftPages }, mode: 'quiz', step: 'time' }); };
  const copyPages = async () => {
    const part = chunkPages(uncovered, Infinity)[0];
    if (!part) return;
    const text = buildManualPrompt({ slot: promptSlot, difficulty: 'Normal', chunk: part, avoid: manualMade.map(x => x.q),
      keyTerms, count: Math.max(3, uncovered.length * 3) });
    try { await navigator.clipboard.writeText(text); setCopied('Copied!'); }
    catch { setCopied(text); }
  };
  const copy = async (missingOnly = false, more = 0) => {
    const text = buildManualPrompt({ slot: promptSlot, difficulty: 'Normal', chunk: chunk!, avoid: manualMade.map(x => x.q),
      keyTerms: missingOnly ? missingCore : keyTerms, count: more || (missingOnly ? Math.max(3, missingCore.length) : chunkCount) });
    try { await navigator.clipboard.writeText(text); setCopied('Copied!'); }
    catch { setCopied(text); }
  };
  const usePasted = () => {
    const reply = parsePastedReply(pasted, promptSlot, new Set(ask!.doc.pages.map(p => p.n)), chunkCount);
    if (reply.error) return setError(reply.error);
    if (!reply.items.length) return setError(`No question could be used (${reply.dropped} invalid). Each needs a clear question, its answer, the required choices and a page number from this lesson.`);
    const before = readyFor(ask!.doc).length;
    const deck = toCards(reply.items, true);
    const seen = new Set(manualMade.map(x => norm(x.q)));
    const fresh = reply.items.filter(x => !seen.has(norm(x.q)) && !!seen.add(norm(x.q)));
    setManualMade([...manualMade, ...fresh]);
    setManualDropped(manualDropped + reply.dropped);
    const total = manualMade.length + fresh.length;
    setManualNote(`Added ${fresh.length} question${fresh.length === 1 ? '' : 's'}. Dropped ${reply.dropped} invalid.${deck.length - before < fresh.length ? ' Some were already saved.' : ''}${total < chunkCount ? ` So far: ${total} of ${chunkCount}.` : ''}`);
    setError(''); setPasted(''); setCopied('');
  };
  const startManual = () => {
    const mine = new Set(manualMade.map(x => norm(x.q)));
    const name = title(ask!.doc), d = decks[name];
    const cards = (d?.[slot] ?? []).filter(c => mine.has(norm(c.q)));
    start(cards, Math.min(cards.length, items));
  };
  const remove = async (doc: Doc) => {
    if (!(await askDelete('Delete this lesson?', title(doc)))) return;
    forgetDocument(doc.hash);
    setDocs(d => d.filter(x => x.hash !== doc.hash));
    setDecks(d => { const n = { ...d }; delete n[title(doc)]; return n; });
    setS(null);
  };
  const pick = <T extends string | number>(value: T, set: (v: T) => void, list: T[], show: (v: T) => string = String) =>
    <div className="pills">{list.map(o => <button type="button" key={o} aria-pressed={value === o} onClick={() => set(o)}>{show(o)}</button>)}</div>;

  const q = active?.questions[active.index];
  const card = flash && decks[flash.lesson]?.cards.find(c => c.id === flash.queue[0]);
  const rateCard = (r: 'Again' | 'Good') => {
    activity();
    if (!flash || !card) return;
    setDecks(d => ({ ...d, [flash.lesson]: { ...d[flash.lesson], cards: d[flash.lesson].cards.map(c => c.id === card.id ? rate(c, r) : c) } }));
    setFlash({ ...flash, queue: flash.queue.slice(1), back: false });
  };

  // "General" ang folder ng mga lesson na wala pang subject, para walang nawawala.
  const general: Subject = { id: 'general', name: 'General', color: '#c5defa' };
  const subject = open === 'general' ? general : subjects.find(x => x.id === open);
  const inFolder = (id: string) => docs.filter(d => folderOf(d.hash, folders, subjects) === (id === 'general' ? '' : id));
  const due = (doc: Doc) => (ready(doc).length ? dueCards(decks[title(doc)]?.cards, now) : []);
  const removeFolder = async (x: Subject) => {
    if (!(await askDelete('Delete this folder? The lessons will move to General.', x.name))) return;
    setSubjects(list => list.filter(y => y.id !== x.id)); setOpen('');
  };
  return (
    <div className="recall lessons">
      <div className="bar">
        <h2>My lessons ({docs.length})</h2>
      {subject ? (
      <label className="upload add">
        <b>{busy && !ask ? busy : '+ Upload'}</b>
                <input type="file" accept=".pdf,.pptx" disabled={!!busy} onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      ) : <button type="button" className="upload add" onClick={() => setEditing('new')}><b>+ Add folder</b></button>}
      </div>
      {docs.length > 1 && <input type="search" aria-label="Search lesson" placeholder="Search lesson" value={find} onChange={e => setFind(e.target.value)} />}
      {!docs.length && <p className="muted">Add a folder, then upload your lessons inside it.</p>}
      {busy && !ask && <div className="spinner" role="status" aria-label="Loading" />}
      {error && !ask && <p role="alert">{error}</p>}

      {s?.done && (
        <section className="card score">
          <div style={{ textAlign: 'center' }}><Mascot size={120} mood={score(s) / s.questions.length >= 0.8 ? 'excited' : score(s) / s.questions.length >= 0.5 ? 'happy' : 'sad'} /></div>
          <h2>{score(s)}/{s.questions.length} ({Math.round(score(s) / s.questions.length * 100)}%)</h2>
          {finishedDoc && (leftPages.length ? <div role="alert">
            <p><b>Your lesson is not done yet.</b> Pages {leftPages.map(p => p.n).join(', ')} have no questions yet. Continue with them, or retry the previous quiz?</p>
            <div className="pills">
              <button type="button" className="main" onClick={continueLesson}>Continue the lesson</button>
              <button type="button" onClick={() => setS({ ...s, done: false, picked: {}, marks: {}, index: 0, late: undefined, end: 0, due: 0 })}>Retry previous quiz</button>
            </div>
          </div> : <p><small>Lesson complete: every page has questions.</small></p>)}
          {s.questions.map((x, i) => (
            <p key={x.id}><b>{i + 1}. <M text={x.q} /></b><br />{correct(x, s.picked[x.id], s.marks) ? 'Correct:' : 'Wrong:'} <M text={s.picked[x.id] || 'No answer'} />
              {!correct(x, s.picked[x.id], s.marks) && <><br />Correct answer: <M text={x.a} /></>}<br /><small className="steps"><M text={x.explanation} /> (page {x.page})</small></p>
          ))}
          <button type="button" onClick={() => setS(null)}>Close</button>
        </section>
      )}

      {subject ? (
        <>
          <div className="subj-head">
            <button type="button" className="nav-btn" aria-label="Back to all subjects" onClick={() => setOpen('')}><Chevron /></button>
            <h2>{subject.name}</h2>
            <details>
              <summary aria-label="Folder options" hidden={open === 'general'}>⋮</summary>
              <button type="button" onClick={() => setEditing(subject)}>Edit</button>
              <button type="button" onClick={() => removeFolder(subject)}>Delete folder</button>
            </details>
          </div>
          <div className="subj-tabs">
            {(['Lessons', 'Practice', 'Progress'] as const).map(t => <button type="button" key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
          </div>
          {tab === 'Lessons' && !inFolder(open).length && <p className="muted">No lessons yet. Upload one here, or move a lesson into this folder.</p>}
          {tab === 'Practice' && (
            <section className="card">
              <h2>{inFolder(open).reduce((n, d) => n + due(d).length, 0)}</h2>
              <small>cards due today</small>
              {inFolder(open).filter(d => due(d).length).map((d, i) => (
                <button type="button" key={d.hash} className={i ? '' : 'main'} onClick={() => openCards(title(d), due(d))}>Review {title(d)} ({due(d).length})</button>
              ))}
            </section>
          )}
          {tab === 'Progress' && <Progress attempts={inFolder(open).flatMap(d => (decks[title(d)]?.attempts ?? []).map(a => ({ ...a, name: title(d) })))} />}
        </>
      ) : (
        <>
          <div className="subj-head"><h3>My subjects</h3></div>
          {!subjects.length && !inFolder('general').length && <p className="muted">Add a class in Schedule or tap Add folder.</p>}
          <div className="subj-grid">
            {[...subjects, ...(inFolder('general').length ? [general] : [])].map(x => {
              const list = inFolder(x.id), n = list.reduce((sum, d) => sum + due(d).length, 0);
              return { x, list, n, u: urgency(x.name, n, shownClasses(), load('juantools-exams', [])) };
            }).sort((a, b) => a.u.rank - b.u.rank || a.u.at - b.u.at || a.x.name.localeCompare(b.x.name)).map(({ x, list, n, u }) => {
              return (
                <button type="button" className="folder" key={x.id} style={{ '--c': x.color, '--t': textOn(x.color) } as React.CSSProperties} onClick={() => { setOpen(x.id); setTab('Lessons'); }}>
                  <svg viewBox="0 0 128 100" preserveAspectRatio="none" aria-hidden="true">
                    <path className="f-back" d="M0 10Q0 0 10 0H44Q50 0 54 6L60 14H118Q128 14 128 24V90Q128 100 118 100H10Q0 100 0 90Z" />
                    <rect className="f-paper" x="3" y="19" width="122" height="30" rx="7" />
                    <path className="f-front" d="M0 36Q0 27 10 27H128V90Q128 100 118 100H10Q0 100 0 90Z" />
                    <path className="f-shine" d="M0 36Q0 27 10 27H128V90Q128 100 118 100H10Q0 100 0 90Z" />
                  </svg>
                  <b>{x.name}</b><small>{u.label || (n ? `${n} due` : `${list.length} ${list.length === 1 ? 'lesson' : 'lessons'}`)}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
      {editing && <SubjectForm subject={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} onSave={x => {
        if (editing !== 'new' && !same(editing.name, x.name)) for (const key of ['juantools-classes', 'juantools-exams'])
          save(key, load<{ subject: string }[]>(key, []).map(c => (same(c.subject, editing.name) ? { ...c, subject: x.name } : c)));
        setSubjects(list => (list.some(y => y.id === x.id) ? list.map(y => (y.id === x.id ? x : y)) : [...list, x])); setEditing(undefined);
      }} />}

      {(!subject || tab === 'Lessons') && (subject ? inFolder(open) : find.trim() ? docs : []).filter(d => title(d).toLowerCase().includes(find.trim().toLowerCase())).map(doc => {
        const last = decks[title(doc)]?.attempts.at(-1);
        return (
          <section className="card lesson" key={doc.hash}>
            <div className="lesson-head">
              <h2>{title(doc)}</h2>
              <details>
                <summary aria-label={`More options for ${title(doc)}`}>⋮</summary>
                <button type="button" onClick={() => remove(doc)}>Delete</button>
                {!!subjects.length && (
                  <label>Move to folder
                    <select className="subj-move" value={folderOf(doc.hash, folders, subjects)} onChange={e => setFolders(f => ({ ...f, [doc.hash]: e.target.value }))}>
                      <option value="">General</option>
                      {subjects.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                  </label>
                )}
              </details>
            </div>
            <small>{doc.pages.length} pages{last ? ` · Score ${last.score}/${last.total}` : ' · No score yet'}</small>
            <progress aria-label="Last score" value={last?.score ?? 0} max={last?.total || 1} />
            <div className="pills">
              <button type="button" className="main" onClick={() => { setError(''); setAsk({ doc, mode: 'quiz', step: 'type' }); }}>Quiz</button>
              <button type="button" onClick={() => { setError(''); setAsk({ doc, mode: 'cards', step: 'time' }); }}>Flashcards</button>
            </div>
          </section>
        );
      })}

      {ask && (
        <div className="modal" role="dialog" aria-modal="true">
          <section className={`card ask-sheet${manual ? ' manual' : ''}`}>
            <div className="ask-body">
            {ask.step === 'type' ? (
              <>
                <h2>What type of quiz?</h2>
                {pick(type, setType, ['Multiple', 'True/False', 'Identification', 'Mixed', 'Solve', 'Explain'] as QuizType[], t => ({ Multiple: 'Multiple choice', 'True/False': 'True or False', Identification: 'Identification', Mixed: 'Mix', Solve: 'Solve', Explain: 'Explain' })[t])}
                {type === 'Solve' && <small>Equations and word problems, with step-by-step answers.</small>}
                {type === 'Explain' && <small>Answer why and how in your own words, then check yourself.</small>}
                {type === 'Mixed' && <small>Mix of Multiple choice and True or False only. No Identification.</small>}
                <p>How many questions?</p>
                {pick(items, setItems, [5, 10, 20])}
                <button type="button" className="main" onClick={() => setAsk({ ...ask, step: 'time' })}>Next</button>
              </>
            ) : (
              <>
                {ask.mode === 'quiz'
                  ? <><h2>How long?</h2>{pick(per ? -1 : minutes, m => { setMinutes(m); setPer(0); }, [0, 5, 10, 15, 30], m => m ? `${m} min` : 'No timer')}
                    {type !== 'Explain' && <button type="button" className={per ? 'main' : ''} aria-pressed={per > 0} onClick={() => { if (!per) setPer(30); }}>Seconds per question</button>}
                    {type !== 'Explain' && per > 0 && pick(per, setPer, [10, 15, 30, 60], n => `${n} sec`)}</>
                  : <><h2>How many flashcards?</h2>{pick(items, setItems, [5, 10, 20])}</>}
                {manual && <h2>Copy-paste mode</h2>}
                {manual && <div className="ask-back"><button type="button" className="ask-link" onClick={() => { setManual(false); setError(''); }}>Back to Start</button></div>}
                {manual && <div className="pills" role="group" aria-label="Copy-paste size">
                  <button type="button" aria-pressed={allLesson} className={allLesson ? 'main' : ''} onClick={() => setAllLesson(true)}>All lesson in one prompt</button>
                  <button type="button" aria-pressed={!allLesson} className={!allLesson ? 'main' : ''} onClick={() => setAllLesson(false)}>By parts (long lessons)</button>
                </div>}
                {manual && chunk && <>
                  {chunks.length > 1 && <p><b>Part {manualPart + 1} of {chunks.length}</b> — pages {chunk.pageFrom}-{chunk.pageTo} (~{chunk.chars.toLocaleString()} chars). Long lessons are split so nothing is skipped and each paste stays cheap.</p>}
                  <h3 className="ask-h">1 · Copy the prompt</h3>
                  <small>Paste it into your AI chat app, then copy the whole reply.</small>
                  <button type="button" className="main" onClick={() => copy()}>Copy prompt</button>
                  {copied.length > 20 ? <textarea readOnly rows={4} value={copied} onFocus={e => e.target.select()} /> : <small> {copied}</small>}
                  <h3 className="ask-h">2 · Paste the reply</h3>
                  <textarea rows={5} aria-label="AI reply" value={pasted} onChange={e => setPasted(e.target.value)} />
                  <button type="button" className="main" disabled={!pasted} onClick={usePasted}>Add these questions</button>
                  {manualNote && <p className="ask-status" role="status">{manualNote}</p>}
                  {manualMade.length > 0 && <p className="ask-progress">Questions: {Math.min(manualMade.length, items)} of {items}{textPages.length > 1 && ` · Pages covered: ${textPages.length - uncovered.length} of ${textPages.length}`}</p>}
                  {manualMade.length > 0 && <details className="ask-more">
                    <summary>More options</summary>
                    {!!(coverage.covered.length + coverage.missing.length) && <p><small>Key terms covered: {coverage.covered.map(t => `${t.term} ✓`).join(', ') || 'none'}{!!coverage.missing.length && ` · Missing: ${coverage.missing.map(t => t.term).join(', ')}`}</small></p>}
                    {!!missingCore.length && <button type="button" onClick={() => copy(true)}>Copy prompt for missing terms</button>}
                    {uncovered.length > 0 && <button type="button" onClick={copyPages}>Copy prompt for the {uncovered.length} page{uncovered.length === 1 ? '' : 's'} not covered yet (page {uncovered.map(p => p.n).join(', ')})</button>}
                    {!uncovered.length && manualMade.length > 0 && manualMade.length < chunkCount && <button type="button" onClick={() => copy(false, chunkCount - manualMade.length)}>Copy prompt for the {chunkCount - manualMade.length} missing questions</button>}
                  </details>}
                  {chunks.length > 1 && <div className="pills">
                    {manualPart > 0 && <button type="button" onClick={() => goPart(manualPart - 1)}>Previous part</button>}
                    {manualPart < chunks.length - 1 && <button type="button" onClick={() => goPart(manualPart + 1)}>Next part</button>}
                  </div>}
                </>}
              </>
            )}
            </div>
            <div className="ask-foot">
              {error && <p role="alert">{error}</p>}
              {!manual && <>
                <p><small>The lesson text will be sent to an external AI.</small></p>
                <button type="button" className="main" disabled={!!busy} onClick={go}>{busy ? 'Generating...' : 'Start'}</button>
                {busy && <LoadingPop message={busy} done={progressDone} />}
                <button type="button" className="ask-link" disabled={!!busy} onClick={() => { setManual(!manual); setError(''); }}>Not working? Use copy-paste</button>
              </>}
              {manual && <>
                <button type="button" className="main" disabled={!manualMade.length} onClick={startManual}>Start with {Math.min(manualMade.length, items)} questions</button>
                {manualDropped > 0 && <small>{manualDropped} invalid so far.</small>}
              </>}
              <button type="button" className="ask-close" disabled={!!busy} onClick={() => { setAsk(undefined); setManual(false); setPasted(''); setCopied(''); }}>Close</button>
            </div>
          </section>
        </div>
      )}

      {active && q && (
        <div className="modal" role="dialog" aria-modal="true">
          <section className="card">
            <small>{active.index + 1} of {active.questions.length}{active.end > 0 && ` · ${Math.max(0, Math.ceil((active.end - now) / 1000))}s`}
              {!!active.due && answered === undefined && <b style={active.due - now <= 5000 ? { color: '#e5484d' } : undefined}> · {Math.max(0, Math.ceil((active.due - now) / 1000))}s</b>}</small>
            <div className="qbar"><i style={{ width: `${(active.index + 1) / active.questions.length * 100}%` }} /></div>
            <p className="question"><M text={q.q} /></p>
            {q.choices.map((c, i) => (
              <button type="button" key={c} disabled={answered !== undefined} className={'opt' + (answered === undefined ? '' : c === q.a ? ' right' : c === answered ? ' wrong' : ' dim')}
                onClick={() => setS({ ...active, picked: { ...active.picked, [q.id]: c } })}>
                <i>{'ABCD'[i]}</i><span><M text={c} />{answered !== undefined && c === q.a && <small><M text={q.explanation} /></small>}</span>
              </button>
            ))}
            {active.late === q.id && <p role="alert">Time’s up!</p>}
            {q.points && (answered === undefined ? (
              <form key={q.id} onSubmit={e => { e.preventDefault(); setS({ ...active, picked: { ...active.picked, [q.id]: typed.trim() } }); }}>
                <textarea className="ident" rows={4} aria-label="Your explanation" placeholder="Explain in your own words" value={typed} onChange={e => setTyped(e.target.value)} />
                <button type="submit" className="main">{typed.trim() ? 'Compare my answer' : 'Show the answer'}</button>
              </form>
            ) : (
              <div role="status">
                {answered && <p><small>Your answer</small><br /><M text={answered} /></p>}
                <p><small>Model answer</small><br /><M text={q.a} /></p>
                <ul>{q.points.map(p => <li key={p}><M text={p} /></li>)}</ul>
                {active.marks?.[q.id] === undefined && active.late !== q.id && <div className="pills">
                  <button type="button" onClick={() => setS({ ...active, marks: { ...active.marks, [q.id]: false } })}>I missed it</button>
                  <button type="button" className="main" onClick={() => setS({ ...active, marks: { ...active.marks, [q.id]: true } })}>I got it</button>
                </div>}
              </div>
            ))}
            {!q.points && !q.choices.length && (answered === undefined ? (
              <form key={q.id} onSubmit={e => { e.preventDefault(); if (typed.trim()) setS({ ...active, picked: { ...active.picked, [q.id]: typed.trim() } }); }}>
                <input className="ident" autoFocus aria-label="Your answer" placeholder="Type your answer" autoComplete="off" autoCorrect="off" spellCheck={false} value={typed} onChange={e => setTyped(e.target.value)} />
                <div className="pills">
                  <button type="button" onClick={() => setS({ ...active, picked: { ...active.picked, [q.id]: '' } })}>I don't know</button>
                  <button type="submit" className="main" disabled={!typed.trim()}>Check</button>
                </div>
              </form>
            ) : (
              <div role="status">
                <p>{correct(q, answered) ? 'Correct!' : 'Not quite.'} Answer: <b><M text={q.a} /></b></p>
              </div>
            ))}
            {answered !== undefined && (!q.points || active.marks?.[q.id] !== undefined) && <button type="button" className="main" onClick={next}>Next</button>}
            <button type="button" onClick={finish}>Finish</button>
          </section>
        </div>
      )}

      {flash && (
        <div className="modal" role="dialog" aria-modal="true">
          <section className="card">
            {card ? (
              <>
                <small>{flash.queue.length} left</small>
                <button type="button" className={flash.back ? 'flash back' : 'flash'} onClick={() => setFlash({ ...flash, back: !flash.back })}>
                  <b><M text={flash.back ? card.a : card.q} /></b><small>{flash.back ? <M text={card.explanation} /> : 'Tap to see the answer'}</small>
                </button>
                {flash.back && <div className="pills"><button type="button" onClick={() => rateCard('Again')}>I don't know it yet</button><button type="button" className="main" onClick={() => rateCard('Good')}>I know it</button></div>}
              </>
            ) : <h2>No more cards!</h2>}
            <button type="button" onClick={() => setFlash(undefined)}>Close</button>
          </section>
        </div>
      )}
    </div>
  );
}
