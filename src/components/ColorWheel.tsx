import { useState } from 'react';

/** hsl (h 0-360, s at l 0-1) -> #rrggbb */
const hex = (h: number, s: number, l: number) => '#' + [0, 8, 4].map(n => {
  const k = (n + h / 30) % 12;
  return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
}).join('');

/** Pindutin o i-drag sa bilog para pumili ng kulay. Ang slider ay para sa liwanag. */
export default function ColorWheel({ color, onChange }: { color: string; onChange: (c: string) => void }) {
  const [light, setLight] = useState(75);
  const [at, setAt] = useState({ h: 260, s: 0.8, x: 18, y: 55, picked: false });
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), half = box.width / 2;
    let dx = (e.clientX - box.left - half) / half, dy = (e.clientY - box.top - half) / half;
    const r = Math.hypot(dx, dy);
    if (r > 1) { dx /= r; dy /= r; }
    const h = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360, s = Math.min(1, r);
    setAt({ h, s, x: 50 + dx * 50, y: 50 + dy * 50, picked: true });
    onChange(hex(h, s, light / 100));
  };
  return (
    <div className="wheel-box">
      <div className="wheel" role="img" aria-label="Color wheel"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
        onPointerMove={e => { if (e.buttons) pick(e); }}>
        {at.picked && <span style={{ left: `${at.x}%`, top: `${at.y}%` }} />}
      </div>
      <span className="wheel-now" style={{ background: color }} />
      <input type="range" min={30} max={90} value={light} aria-label="Brightness"
        onChange={e => { const l = Number(e.target.value); setLight(l); onChange(hex(at.h, at.s, l / 100)); }} />
    </div>
  );
}
