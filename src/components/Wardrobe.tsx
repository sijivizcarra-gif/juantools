import { useEffect, useState } from 'react';
import Mascot from './Mascot';
import { buddies, buddy, choose, load, rewards, toggle, wearing } from '../lib/streak';
import '../styles/streak.css';

/** Bihisan si Juan at pumili ng pet. Reward ng streak; lumalabas agad sa Home. */
export default function Wardrobe({ preview = false }: { preview?: boolean }) {
  const [, refresh] = useState(0);
  useEffect(() => {
    const change = () => refresh(x => x + 1);
    addEventListener('juantools-wear', change);
    return () => removeEventListener('juantools-wear', change);
  }, []);
  const { best } = load();
  const item = (key: string, days: number, label: string, on: boolean, tap: () => void) => (
    <button type="button" key={key} disabled={best < days} aria-pressed={on} onClick={tap}>
      <b>{days || ''}</b><span>{label}</span><small>{best < days ? `${days}-day streak` : on ? 'Suot na' : 'Tap'}</small></button>
  );
  return (
    <div className="wardrobe">
      {preview && <div className="wardrobe-preview"><Mascot mine size={120} /></div>}
      <h3>Outfit ni Juan</h3>
      <div className="streak-grid">{rewards.filter(r => !buddies.some(p => p.id === r.id)).map(r => item(r.id, r.days, r.label, wearing().includes(r.id), () => toggle(r.id)))}</div>
      <h3>Pet sa Home</h3>
      <div className="streak-grid">{buddies.map(p => item(p.id, p.days, p.label, buddy() === p.id, () => choose(p.id)))}</div>
    </div>
  );
}
