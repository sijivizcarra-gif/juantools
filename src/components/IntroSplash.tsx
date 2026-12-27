import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Mascot from './Mascot';
import { GooeyText } from './ui/gooey-text-morphing';

const titleChars = 'JuanTools'.split('');
const tagline = 'Lahat ng kailangan mo sa pag-aaral.';
const taglineWords = tagline.split(' ');

const pills = [
  { label: 'Recall', bg: 'var(--block-lilac)' },
  { label: 'Focus', bg: 'var(--block-coral)' },
  { label: 'PDF', bg: 'var(--block-mint)' },
  { label: 'GWA', bg: 'var(--block-pink)' },
  { label: 'Allowance', bg: 'var(--block-cream)' },
];

export default function IntroSplash({ onDone }: { onDone: () => void }) {
  const [exiting, setExiting] = useState(false);
  const doneRef = useRef(onDone);
  const timers = useRef<number[]>([]);
  const finished = useRef(false);
  doneRef.current = onDone;

  const clearTimers = useCallback(() => {
    timers.current.forEach(id => clearTimeout(id));
    timers.current = [];
  }, []);

  const skip = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    clearTimers();
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      doneRef.current();
      return;
    }
    setExiting(true);
    timers.current.push(window.setTimeout(() => doneRef.current(), 360));
  }, [clearTimers]);

  useEffect(() => {
    timers.current.push(
      window.setTimeout(() => setExiting(true), 2500),
      window.setTimeout(() => {
        if (!finished.current) {
          finished.current = true;
          doneRef.current();
        }
      }, 2950),
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skip();
    };
    addEventListener('keydown', onKey);
    return () => {
      clearTimers();
      removeEventListener('keydown', onKey);
    };
  }, [clearTimers, skip]);

  return (
    <div
      className="intro-splash"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to JuanTools"
      data-exiting={exiting || undefined}
    >
      <button type="button" className="intro-skip" onClick={skip}>Skip</button>

      <div className="intro-blocks" aria-hidden="true">
        <span className="intro-block b1" />
        <span className="intro-block b2" />
        <span className="intro-block b3" />
        <span className="intro-block b4" />
        <span className="intro-block b5" />
      </div>

      <div className="intro-stage">
        <div className="intro-mascot">
          <Mascot size={112} mood="excited" />
        </div>
        <span className="intro-eyebrow">Tara, aral na!</span>
        <h1 className="intro-title" aria-label="JuanTools">
          {titleChars.map((ch, i) => (
            <span
              key={`${ch}-${i}`}
              className={`intro-char${i >= 4 ? ' accent' : ''}`}
              style={{ '--c': i } as CSSProperties}
              aria-hidden="true"
            >
              {ch}
            </span>
          ))}
        </h1>
        <GooeyText
          texts={['Focus', 'Recall', 'Create', 'Achieve']}
          morphTime={0.75}
          cooldownTime={0.25}
          className="intro-gooey"
          textClassName="intro-gooey-text"
        />
        <p className="intro-sub" aria-label={tagline}>
          {taglineWords.map((word, i) => (
            <span
              key={`${word}-${i}`}
              className="intro-word"
              style={{ '--w': i } as CSSProperties}
              aria-hidden="true"
            >
              {word}
            </span>
          ))}
        </p>
        <div className="intro-pills">
          {pills.map((p, i) => (
            <span
              key={p.label}
              className="intro-pill"
              style={{ background: p.bg, '--i': i } as CSSProperties}
            >
              {p.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
