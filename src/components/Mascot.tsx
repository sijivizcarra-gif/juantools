import { buddy, wearing, type Wear } from '../lib/streak';
import { useCallback, useEffect, useRef, useState } from 'react';

// Juan the carabao
export type Mood = 'happy' | 'excited' | 'thinking' | 'sleepy' | 'sad';

const quotes = [
  "Kaya mo 'yan!",
  'One study block at a time!',
  'Proud of you! Keep going',
  'Drink water & stretch a bit',
  'Tara, 25-min Focus tayo?',
  'Galingan sa next quiz!',
  'Pahinga rin pag pagod na',
  'Wanna study Engineering? Try Fel Reviewers!',
];

// Isang beses lang ang intro bubble sa bawat bukas ng app.
let introShown = false;

const eyes = (y: number) => (
  <g className="juan-eyes">
    {[45, 75].map(x => (
      <g key={x}><ellipse cx={x} cy={y} rx="5" ry="6" fill="#2e201b" /><circle cx={x + 2} cy={y - 2.5} r="2" fill="#fff" /></g>
    ))}
  </g>
);
const line = { fill: 'none', stroke: '#2e201b', strokeWidth: 3, strokeLinecap: 'round' as const };

const faces = {
  happy: <>{eyes(60)}<path d="M50 90q10 9 20 0" {...line} /></>,
  excited: <><path d="M39 63q6-10 12 0M69 63q6-10 12 0" {...line} /><path d="M48 88h24q-2 14-12 14T48 88Z" fill="#7a2f35" /></>,
  thinking: <>{eyes(57)}<path d="M38 46l13-3M70 46h12M52 93q8-4 16 1" {...line} /><text x="100" y="34" fontSize="24" fontWeight="900" fill="#5b4bd6">?</text></>,
  sleepy: <><path d="M39 60q6 6 12 0M69 60q6 6 12 0" {...line} /><ellipse cx="60" cy="93" rx="4" ry="5" fill="#7a2f35" /><text x="96" y="34" fontSize="18" fontWeight="900" fill="#5b4bd6">Zz</text></>,
  sad: <>{eyes(62)}<path d="M38 50l12-5M82 50l-12-5M50 96q10-9 20 0" {...line} /><path d="M80 68q7 10 0 12t0-12Z" fill="#7cc4f5" /></>,
};

function Gear({ wear }: { wear: Wear[] }) {
  return <>
    {wear.includes('glasses') && <g fill="none" stroke="#2e201b" strokeWidth="3"><circle cx="45" cy="60" r="11" /><circle cx="75" cy="60" r="11" /><path d="M56 60h8" /></g>}
    {wear.includes('cap') && <g><path d="M60 6l44 16-44 16-44-16z" fill="#1e1b2e" /><path d="M38 31v12q22 10 44 0V31L60 39z" fill="#2f2b4a" /><path d="M96 25v20" stroke="#f5b700" strokeWidth="3" /></g>}
  </>;
}
/** Tarsier at Philippine eagle: mga pet na nakukuha sa streak. */
function Friend({ wear, size }: { wear: 'tarsier' | 'eagle'; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={wear === 'eagle' ? 'Philippine eagle' : 'Tarsier'}>
      {wear === 'tarsier' ? <>
        <path d="M24 46Q2 30 14 12q20 4 28 22ZM96 46q22-16 10-34-20 4-28 22Z" fill="#b98a63" />
        <circle cx="60" cy="66" r="42" fill="#b98a63" />
        {[40, 80].map(x => <g key={x}><circle cx={x} cy="60" r="19" fill="#f5c15a" /><circle cx={x} cy="60" r="12" fill="#2e201b" /><circle cx={x + 4} cy="55" r="4" fill="#fff" /></g>)}
        <path d="M54 88q6 6 12 0" fill="none" stroke="#2e201b" strokeWidth="3" strokeLinecap="round" />
      </> : <>
        <path d="M22 50L6 24l26 12L30 6l20 24L60 2l10 28L90 6l-2 30 26-12-16 26Z" fill="#8a5a36" />
        <circle cx="60" cy="68" r="40" fill="#f4ead8" />
        {[44, 76].map(x => <g key={x}><circle cx={x} cy="60" r="7" fill="#4a7fb5" /><circle cx={x} cy="60" r="3.500" fill="#1e1b2e" /></g>)}
        <path d="M49 72q11-8 22 0 2 18-11 28-4-8-11-28Z" fill="#59606b" />
      </>}
    </svg>
  );
}

function JuanSvg({ size, mood, mine }: { size: number; mood: Mood; mine?: boolean }) {
  const [wear, setWear] = useState(wearing);
  const [pal, setPal] = useState(buddy);
  useEffect(() => {
    const change = () => { setWear(wearing()); setPal(buddy()); };
    addEventListener('juantools-wear', change);
    return () => removeEventListener('juantools-wear', change);
  }, []);
  if (mine && pal !== 'carabao') return <Friend wear={pal} size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`Juan the carabao, ${mood}`}>
      <path d="M32 50C12 56 0 42 6 22q10 20 32 14ZM88 50c20 6 32-8 26-28q-10 20-32 14Z" fill="#6d5a50" />
      <g className="juan-ears">
        <path d="M28 58Q8 54 8 68q14 8 24 0ZM92 58q20-4 20 10-14 8-24 0Z" fill="#a9826b" />
      </g>
      <rect x="26" y="34" width="68" height="78" rx="34" fill="#a9826b" />
      <ellipse cx="60" cy="90" rx="29" ry="21" fill="#f3cbb8" />
      <ellipse cx="50" cy="81" rx="3" ry="4" fill="#9a6255" /><ellipse cx="70" cy="81" rx="3" ry="4" fill="#9a6255" />
      <g fill="#ef9a9a" opacity=".6"><circle cx="34" cy="73" r="6" /><circle cx="86" cy="73" r="6" /></g>
      <g className="juan-hat">
        <path d="M60 8Q86 20 108 42Q60 30 12 42Q34 20 60 8Z" fill={wear.includes('gold') ? '#ffcc00' : '#f0c56e'} stroke={wear.includes('gold') ? '#b07d00' : '#9a6d28'} strokeWidth="2.5" strokeLinejoin="round" />
      </g>
      {faces[mood]}
      <Gear wear={wear} />
    </svg>
  );
}

export default function Mascot({ size, mood = 'happy', interactive = false, hello, mine = false }: { size: number; mood?: Mood; interactive?: boolean; hello?: string; mine?: boolean }) {
  const [pets, setPets] = useState(0);
  const [activeMood, setActiveMood] = useState<Mood | null>(null);
  const [quote, setQuote] = useState<string | null>(null);
  const [hopKey, setHopKey] = useState(0);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(id => clearTimeout(id));
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // Bati muna, tapos magsa-slide sa motivation text.
  const [intro, setIntro] = useState<'hello' | 'quote' | null>(() => (hello && !introShown ? 'hello' : null));
  useEffect(() => {
    if (intro !== 'hello') return;
    const id = window.setTimeout(() => { introShown = true; setIntro('quote'); }, 6000); // lampas sa splash
    return () => clearTimeout(id);
  }, [intro]);
  const text = quote ?? (intro === 'hello' ? hello : intro === 'quote' ? quotes[1] : null);

  const pet = useCallback(() => {
    clearTimers();
    introShown = true;
    setIntro(null);
    const nextPets = pets + 1;
    setPets(nextPets);
    setHopKey(k => k + 1);
    setActiveMood('excited');

    const msg = nextPets === 5
      ? 'Huy nakikiliti ako!'
      : nextPets > 5 && nextPets % 3 === 0
        ? `Pet streak ×${nextPets}! Unstoppable!`
        : quotes[(nextPets - 1) % quotes.length];
    setQuote(msg);

    timers.current.push(
      window.setTimeout(() => setActiveMood(null), 2200),
      window.setTimeout(() => setQuote(null), 3200),
    );
  }, [clearTimers, pets]);

  if (!interactive) return <JuanSvg size={size} mood={mood} mine={mine} />;

  return (
    <span className="juan-wrap">
      {text && (
        <span className="juan-bubble" role="status" aria-live="polite">
          <span className="juan-slide"><span key={text}>{text}</span></span>
        </span>
      )}
      <button
        type="button"
        className="juan-btn"
        aria-label="Pet Juan the carabao"
        title="Click to pet Juan!"
        onClick={pet}
      >
        <span key={hopKey} className={hopKey > 0 ? 'juan-hop' : undefined}>
          <JuanSvg size={size} mood={activeMood ?? mood} mine={mine} />
        </span>
      </button>
      {hopKey > 0 && (
        <span key={`s-${hopKey}`} className="juan-sparks" aria-hidden="true">
          <span>✦</span>
          <span>✦</span>
          <span>✦</span>
        </span>
      )}
    </span>
  );
}
