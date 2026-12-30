import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Mascot from './Mascot';
import { buddies, buddy, choose, count, load, mark, rewards, status, today, wear, wearing } from '../lib/streak';
import '../styles/streak.css';

const Flame = ({ size = 64 }: { size?: number }) => (
  <svg width={size} height={size * 1.25} viewBox="0 0 64 80" aria-hidden="true">
    <path d="M34 2c4 18 26 26 26 48a28 28 0 01-56 0c0-14 8-20 12-30 2 8 6 10 9 11C22 20 28 10 34 2Z" fill="#ff5fa2" />
    <path d="M33 34c3 11 15 15 15 28a16 16 0 01-32 0c0-10 7-13 10-21 2 5 4 6 6 6-2-5-1-9 1-13Z" fill="#ffc1dc" />
  </svg>
);
const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** Lunes hanggang Linggo ng linggong ito. */
function week() {
  const now = Date.parse(today()), monday = now - ((new Date(now).getUTCDay() + 6) % 7) * 86_400_000;
  return letters.map((l, i) => ({ l, day: new Date(monday + i * 86_400_000).toISOString().slice(0, 10) }));
}
const petName = () => { try { return JSON.parse(localStorage.getItem('juantools-pet') ?? 'null')?.name || 'Juan'; } catch { return 'Juan'; } };

/** Para sa naka-login lang. */
export default function Streak({ signedIn }: { signedIn: boolean }) {
  const [view, setView] = useState<'day' | 'all' | null>(null);
  const [, refresh] = useState(0);
  const art = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!signedIn) { setView(null); return; }
    const done = () => { if (mark()) setView('day'); };
    const open = () => setView('all');
    addEventListener('juantools-activity', done); addEventListener('juantools-streak', open);
    return () => { removeEventListener('juantools-activity', done); removeEventListener('juantools-streak', open); };
  }, [signedIn]);

  if (!view || !signedIn) return null;
  const { days, best } = load(), n = count(days);
  const won = rewards.find(r => r.days === n), next = rewards.find(r => r.days > n);

  const share = async () => {
    const svg = art.current?.querySelector('.juan-mascot svg, svg[role="img"]');
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fbf3f7'; g.fillRect(0, 0, 1080, 1920);
    const draw = async (el: Element, x: number, y: number, w: number, h: number) => {
      const copy = el.cloneNode(true) as SVGElement;
      copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copy.setAttribute('width', String(w)); copy.setAttribute('height', String(h));
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
      await img.decode(); g.drawImage(img, x, y, w, h);
    };
    try {
      if (svg) await draw(svg, 140, 420, 700, 700);
      const flame = art.current?.querySelector('.streak-flame svg');
      if (flame) await draw(flame, 720, 780, 240, 300);
      g.fillStyle = '#1e1b2e'; g.textAlign = 'center';
      g.font = '800 320px sans-serif'; g.fillText(String(n), 540, 1460);
      g.font = '800 80px sans-serif'; g.fillText('day study streak', 540, 1580);
      g.fillStyle = '#b0306a'; g.fillText('JuanTools', 540, 1780);
      const blob = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/png'));
      if (!blob) return;
      const file = new File([blob], `juantools-streak-${n}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); }
    } catch { /* kinansela ang share */ }
  };

  const from = [...rewards].reverse().find(r => r.days <= n)?.days ?? 0;
  const go = (page: string) => { setView(null); location.hash = page; };

  return createPortal(
    <div className={'streak ' + view} role="dialog" aria-modal="true" aria-label="Study streak">
      {view === 'day' ? (
        <div className="streak-party">
          {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 8) * 0.25}s` }} />)}
          <div className="streak-badge"><Flame size={190} /><b>{n}</b></div>
          <div className="streak-buddy"><Mascot size={96} mood="excited" /></div>
          <h2>{n}-day streak!</h2>
          <p>{won ? `New reward unlocked: ${won.label}` : next ? `${next.days - n} more days to unlock ${next.label}.` : 'You have every reward.'}</p>
          <button type="button" className="main" onClick={() => setView('all')}>Continue</button>
        </div>
      ) : (
        <div className="streak-sheet">
          <header>
            <div><span>Streak days</span><b>{n}</b></div>
            <button type="button" aria-label="Close" onClick={() => setView(null)}>✕</button>
          </header>
          <div className="streak-art" ref={art}><Mascot mine size={170} mood={n ? 'excited' : 'sleepy'} /><span className="streak-flame"><Flame /></span></div>
          <p className="streak-name">{petName()}</p>
          <p>Streak freezes: {status(days).freezes} of 2. You earn one every 7 days, and it covers a missed day.</p>
          <div className="streak-bar" role="progressbar" aria-valuenow={n} aria-valuemax={next?.days ?? n}>
            <span style={{ width: `${next ? Math.max(6, ((n - from) / (next.days - from)) * 100) : 100}%` }} />
            <em>{next ? `${n}/${next.days}` : n}</em>
          </div>
          <p>{next ? `${next.days - n} days to unlock ${next.label}` : 'All rewards unlocked'}</p>

          <section className="streak-week">
            {week().map(d => <span key={d.day} className={days.includes(d.day) ? 'on' : d.day === today() ? 'now' : ''}>{d.l}<i>{days.includes(d.day) ? '✓' : ''}</i></span>)}
          </section>

          <section>
            <h3>Keep your streak</h3>
            <p>{days.includes(today()) ? 'Done for today.' : 'Do any one of these today.'}</p>
            <button type="button" onClick={() => go('recall')}>Review flashcards or take a quiz</button>
            <button type="button" onClick={() => go('focus')}>Finish a focus timer</button>
          </section>

          <section>
            <h3>Your pet</h3>
            <p>Shown on your Home page.</p>
            <div className="streak-grid">
              {buddies.map(p => <button type="button" key={p.id} disabled={best < p.days} aria-pressed={buddy() === p.id} onClick={() => { choose(p.id); refresh(x => x + 1); }}>
                <b>{p.days || <Flame size={24} />}</b><span>{p.label}</span></button>)}
            </div>
          </section>

          <section>
            <h3>Carabao outfit</h3>
            <p>Tap to equip. Tap again to remove.</p>
            <div className="streak-grid">
              {rewards.filter(r => !buddies.some(p => p.id === r.id)).map(r => <button type="button" key={r.id} disabled={best < r.days} aria-pressed={wearing() === r.id} onClick={() => { wear(wearing() === r.id ? 'none' : r.id); refresh(x => x + 1); }}>
                <b>{r.days}</b><span>{r.label}</span></button>)}
            </div>
            <p>Best: {best} days · Active: {days.length} days</p>
          </section>

          {n > 0 && <button type="button" className="main streak-share" onClick={() => void share()}>Share my streak</button>}
        </div>
      )}
    </div>, document.body);
}
