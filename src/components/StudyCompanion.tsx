import { askDelete } from '../lib/confirm';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import Card from './Card';
import Mascot from './Mascot';

type PetKind = 'juan' | 'cat' | 'dog' | 'frog' | 'plant' | 'star' | 'custom';
type PetProfile = { kind: PetKind; name: string; customImg?: string };
type EntryTag = 'note' | 'realization' | 'vent';
type JournalEntry = { id: number; tag: EntryTag; text: string; createdAt: string };

const PET_KEY = 'juantools-pet';
const JOURNAL_KEY = 'juantools-journal';

const defaultPet: PetProfile = { kind: 'juan', name: 'Juan' };

const builtInPets: { kind: Exclude<PetKind, 'custom'>; label: string }[] = [
  { kind: 'juan', label: 'Juan' },
  { kind: 'cat', label: 'Cat' },
  { kind: 'dog', label: 'Dog' },
  { kind: 'frog', label: 'Frog' },
  { kind: 'plant', label: 'Plant' },
  { kind: 'star', label: 'Star' },
];

const tagMeta: Record<EntryTag, { label: string; bg: string }> = {
  note: { label: 'Note', bg: 'var(--block-mint)' },
  realization: { label: 'Realization', bg: 'var(--block-cream)' },
  vent: { label: 'Frustration', bg: 'var(--block-pink)' },
};

const tagReplies: Record<EntryTag, string[]> = {
  note: ['Noted! Future you will thank you', 'Saved safely. Keep going!'],
  realization: ['Whoa, great insight!', 'Love that aha moment!'],
  vent: ['Deep breath — valid feelings. Nandito lang ako', 'Take a short break, kaya mo pa rin ’yan'],
};

const petCheers = [
  "Kaya mo 'yan!",
  'I’m right here with you while you review!',
  'Small progress is still progress',
  'Drink some water!',
];

const loadPet = (): PetProfile => {
  try {
    const raw = JSON.parse(localStorage.getItem(PET_KEY) ?? 'null');
    if (raw && typeof raw.kind === 'string' && typeof raw.name === 'string') return raw;
  } catch { /* ignore */ }
  return defaultPet;
};

const loadJournal = (): JournalEntry[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(JOURNAL_KEY) ?? '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
};

function PetArt({ pet, size = 76 }: { pet: PetProfile; size?: number }) {
  if (pet.kind === 'custom' && pet.customImg) {
    return <img src={pet.customImg} alt={pet.name || 'Custom study pet'} width={size} height={size} className="pet-custom-img" />;
  }
  if (pet.kind === 'cat') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={pet.name}>
        <polygon points="18,45 24,14 44,34" fill="#f5b895" stroke="#5b3e31" strokeWidth="3" strokeLinejoin="round" />
        <polygon points="82,45 76,14 56,34" fill="#f5b895" stroke="#5b3e31" strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="50" cy="58" rx="34" ry="30" fill="#ffd4b8" stroke="#5b3e31" strokeWidth="3" />
        <circle cx="38" cy="55" r="4" fill="#2e201b" /><circle cx="62" cy="55" r="4" fill="#2e201b" />
        <circle cx="30" cy="64" r="5" fill="#f59ea5" opacity=".7" /><circle cx="70" cy="64" r="5" fill="#f59ea5" opacity=".7" />
        <polygon points="46,63 54,63 50,68" fill="#e07a7a" />
        <path d="M43 72q7 6 7 0 0 6 7 0" fill="none" stroke="#5b3e31" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (pet.kind === 'dog') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={pet.name}>
        <ellipse cx="18" cy="52" rx="11" ry="22" transform="rotate(-14 18 52)" fill="#9c7154" />
        <ellipse cx="82" cy="52" rx="11" ry="22" transform="rotate(14 82 52)" fill="#9c7154" />
        <circle cx="50" cy="54" r="32" fill="#d9b38c" stroke="#5b3e31" strokeWidth="3" />
        <ellipse cx="50" cy="66" rx="18" ry="13" fill="#f5e3cc" />
        <circle cx="38" cy="49" r="4.5" fill="#2e201b" /><circle cx="62" cy="49" r="4.5" fill="#2e201b" />
        <ellipse cx="50" cy="61" rx="6" ry="4.5" fill="#2e201b" />
        <path d="M44 69q6 6 12 0" fill="none" stroke="#5b3e31" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (pet.kind === 'frog') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={pet.name}>
        <circle cx="32" cy="30" r="13" fill="#8fd694" stroke="#2f5d3a" strokeWidth="3" />
        <circle cx="68" cy="30" r="13" fill="#8fd694" stroke="#2f5d3a" strokeWidth="3" />
        <ellipse cx="50" cy="58" rx="36" ry="28" fill="#a8e6a3" stroke="#2f5d3a" strokeWidth="3" />
        <circle cx="32" cy="29" r="4.5" fill="#1e2b1f" /><circle cx="68" cy="29" r="4.5" fill="#1e2b1f" />
        <circle cx="28" cy="60" r="6" fill="#f7a8b8" opacity=".75" /><circle cx="72" cy="60" r="6" fill="#f7a8b8" opacity=".75" />
        <path d="M36 62q14 12 28 0" fill="none" stroke="#2f5d3a" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (pet.kind === 'plant') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={pet.name}>
        <path d="M50 58V28" stroke="#3c8d56" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="34" cy="30" rx="16" ry="10" transform="rotate(-24 34 30)" fill="#7fd18b" stroke="#2f6e43" strokeWidth="2.5" />
        <ellipse cx="66" cy="26" rx="16" ry="10" transform="rotate(20 66 26)" fill="#9ae2a2" stroke="#2f6e43" strokeWidth="2.5" />
        <polygon points="28,56 72,56 64,88 36,88" fill="#e69b75" stroke="#7d4a32" strokeWidth="3" strokeLinejoin="round" />
        <rect x="24" y="50" width="52" height="10" rx="5" fill="#f0b08d" stroke="#7d4a32" strokeWidth="3" />
        <circle cx="43" cy="70" r="3" fill="#2e201b" /><circle cx="57" cy="70" r="3" fill="#2e201b" />
        <path d="M45 77q5 5 10 0" fill="none" stroke="#2e201b" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (pet.kind === 'star') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={pet.name}>
        <polygon
          points="50,10 62,36 90,39 69,58 75,86 50,72 25,86 31,58 10,39 38,36"
          fill="#ffe47a"
          stroke="#9e7419"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="41" cy="52" r="4" fill="#2e201b" /><circle cx="59" cy="52" r="4" fill="#2e201b" />
        <circle cx="34" cy="59" r="4.5" fill="#f59ea5" opacity=".75" /><circle cx="66" cy="59" r="4.5" fill="#f59ea5" opacity=".75" />
        <path d="M44 61q6 6 12 0" fill="none" stroke="#2e201b" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  return <Mascot size={size} mood="happy" />;
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const max = 160;
        const canvas = document.createElement('canvas');
        canvas.width = max;
        canvas.height = max;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        const scale = Math.max(max / img.width, max / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, max, max);
        ctx.drawImage(img, (max - w) / 2, (max - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function StudyCompanion() {
  const [pet, setPet] = useState<PetProfile>(loadPet);
  const [customOpen, setCustomOpen] = useState(false);
  const [uploadErr, setUploadErr] = useState('');
  const [bubble, setBubble] = useState('Write anything here — notes, realizations, or frustrations.');
  const [hopKey, setHopKey] = useState(0);
  const bubbleTimer = useRef<number | null>(null);

  const [entries, setEntries] = useState<JournalEntry[]>(loadJournal);
  const [tag, setTag] = useState<EntryTag>('note');
  const [filter, setFilter] = useState<'all' | EntryTag>('all');
  const [text, setText] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');

  useEffect(() => {
    try { localStorage.setItem(PET_KEY, JSON.stringify(pet)); } catch { /* walang storage */ }
  }, [pet]);

  useEffect(() => {
    try { localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries)); } catch { /* walang storage */ }
  }, [entries]);

  useEffect(() => () => { if (bubbleTimer.current) clearTimeout(bubbleTimer.current); }, []);

  const say = (msg: string) => {
    setBubble(msg);
    setHopKey(k => k + 1);
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => {
      setBubble(`${pet.name || 'Buddy'} is listening while you review.`);
    }, 3600);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadErr('');
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setPet(prev => ({ ...prev, kind: 'custom', customImg: dataUrl }));
      say('Yay! New look unlocked');
    } catch {
      setUploadErr('Could not load that image. Please try a PNG or JPG.');
    }
  };

  const addEntry = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    const item: JournalEntry = {
      id: Date.now(),
      tag,
      text: trimmed,
      createdAt: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
    };
    setEntries(prev => [item, ...prev]);
    setText('');
    const pool = tagReplies[tag];
    say(pool[Math.floor(Math.random() * pool.length)]);
  };

  const saveEdit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = editText.trim();
    if (!trimmed || editId === null) return;
    setEntries(prev => prev.map(x => (x.id === editId ? { ...x, text: trimmed } : x)));
    setEditId(null);
    setEditText('');
  };

  const visible = filter === 'all' ? entries : entries.filter(x => x.tag === filter);

  return (
    <>
      <Card className="pet-card">
        <div className="pet-stage">
          <button
            type="button"
            className="juan-btn pet-btn"
            aria-label={`Interact with ${pet.name || 'your pet'}`}
            title="Click to cheer up!"
            onClick={() => say(petCheers[hopKey % petCheers.length])}
          >
            <span key={hopKey} className={hopKey > 0 ? 'juan-hop' : undefined}>
              <PetArt pet={pet} size={86} />
            </span>
          </button>
          <div className="pet-info">
            <div className="pet-name-row">
              <h2>{pet.name || 'Study Buddy'}</h2>
              <button
                type="button"
                aria-expanded={customOpen}
                onClick={() => setCustomOpen(!customOpen)}
              >
                {customOpen ? 'Done' : 'Customize pet'}
              </button>
            </div>
            <p className="pet-say" role="status" aria-live="polite">{bubble}</p>
          </div>
        </div>

        {customOpen && (
          <div className="pet-custom">
            <label className="pet-field">
              <span>Pet name</span>
              <input
                maxLength={24}
                value={pet.name}
                placeholder="Name your companion"
                onChange={e => setPet(prev => ({ ...prev, name: e.target.value }))}
              />
            </label>
            <div className="pet-picker" role="group" aria-label="Choose a companion">
              {builtInPets.map(p => (
                <button
                  key={p.kind}
                  type="button"
                  aria-pressed={pet.kind === p.kind}
                  onClick={() => { setPet(prev => ({ ...prev, kind: p.kind })); say(`Hi! I’m ${pet.name || p.label}!`); }}
                >
                  {p.label}
                </button>
              ))}
              {pet.customImg && (
                <button
                  type="button"
                  aria-pressed={pet.kind === 'custom'}
                  onClick={() => setPet(prev => ({ ...prev, kind: 'custom' }))}
                >
                  My drawing
                </button>
              )}
            </div>
            <div className="pet-upload-row">
              <label className="pet-upload-btn">
                Upload pet / drawing
                <input type="file" accept="image/*" onChange={onFile} />
              </label>
              {pet.customImg && (
                <button
                  type="button"
                  onClick={async () => { if (await askDelete('Remove pet photo?', 'Your uploaded photo', 'Remove')) setPet(prev => ({ kind: 'juan', name: prev.name })); }}
                >
                  Remove photo
                </button>
              )}
            </div>
            {uploadErr && <p className="pet-err" role="alert">{uploadErr}</p>}
          </div>
        )}
      </Card>

      <Card className="journal-card">
        <h2>Review Notes &amp; Thoughts</h2>
        <form className="journal-form" onSubmit={addEntry}>
          <div className="journal-tags" role="group" aria-label="Note tag">
            {(['note', 'realization', 'vent'] as EntryTag[]).map(t => (
              <button
                key={t}
                type="button"
                aria-pressed={tag === t}
                style={tag === t ? { background: tagMeta[t].bg, color: 'var(--ink)', borderColor: 'transparent' } : undefined}
                onClick={() => setTag(t)}
              >
                {tagMeta[t].label}
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            aria-label="Write a note, realization, or frustration"
            placeholder={
              tag === 'vent'
                ? 'Let it out — what feels hard or frustrating right now?'
                : tag === 'realization'
                  ? 'What just clicked for you?'
                  : 'Jot down any thought, formula, or reminder…'
            }
            value={text}
            onChange={e => setText(e.target.value)}
          />
          <button type="submit" className="main" disabled={!text.trim()}>Save entry</button>
        </form>

        <div className="journal-filters" role="group" aria-label="Filter entries">
          {(['all', 'note', 'realization', 'vent'] as const).map(f => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'all' ? 'All' : tagMeta[f].label}
            </button>
          ))}
        </div>

        <div className="journal-list">
          {visible.length === 0 && <p className="muted">No entries yet. Your companion is ready to listen.</p>}
          {visible.map(entry => (
            editId === entry.id ? (
              <form key={entry.id} className="journal-edit" onSubmit={saveEdit}>
                <textarea autoFocus rows={2} value={editText} onChange={e => setEditText(e.target.value)} />
                <div className="row">
                  <button type="submit" className="main" disabled={!editText.trim()}>Save</button>
                  <button type="button" onClick={() => setEditId(null)}>Cancel</button>
                </div>
              </form>
            ) : (
              <article key={entry.id} className="journal-entry" style={{ background: tagMeta[entry.tag].bg }}>
                <div className="journal-entry-head">
                  <span className="journal-pill">{tagMeta[entry.tag].label}</span>
                  <small>{entry.createdAt}</small>
                </div>
                <p>{entry.text}</p>
                <div className="journal-entry-actions">
                  <button type="button" onClick={() => { setEditId(entry.id); setEditText(entry.text); }}>Edit</button>
                  <button type="button" className="icon-btn" aria-label="Delete entry" onClick={async () => { if (await askDelete('Delete this entry?', 'This entry')) setEntries(prev => prev.filter(x => x.id !== entry.id)); }}>✕</button>
                </div>
              </article>
            )
          ))}
        </div>
      </Card>
    </>
  );
}
