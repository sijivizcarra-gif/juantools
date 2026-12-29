// The JuanCalc calculator in a floating window. A shadow root keeps its styles and the app's styles apart.
import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import { Settings, X } from 'lucide-react';
import Mascot from '../components/Mascot';

// One fixed size, like a real calculator. Long menus scroll inside it.
const WIDTH = 320, HEIGHT = 580;
let place = { x: 4, y: 9999 }; // starts at the bottom left, clamped into view
// Kept after closing, so the screen and memory are still there when it is opened again.
let body: HTMLDivElement | undefined;

const LOOK = 'juantools-calc-look';
const designs = [['juan', 'JuanTools'], ['navy', 'Navy']] as const;
const colors = [['Theme', 'var(--brand)'], ['Pink', '#c2336b'], ['Green', '#12805c'], ['Blue', '#2563eb'], ['Orange', '#c2500f']] as const;
const shapes = [['Rounded', '11px'], ['Pill', '99px'], ['Square', '5px']] as const;
type Look = { design: string; color: string; shape: string };
const loadLook = (): Look => {
  const base: Look = { design: 'juan', color: 'Theme', shape: 'Rounded' };
  try { return { ...base, ...JSON.parse(localStorage.getItem(LOOK) ?? '{}') }; } catch { return base; }
};

async function load(): Promise<HTMLDivElement> {
  if (body) return body;
  const [{ MathfieldElement }, { css, markup }, { default: start }] = await Promise.all([import('mathlive'), import('./juancalc/view.js'), import('./juancalc/app.js')]);
  // The KaTeX fonts of the app are used, and key sounds are off.
  MathfieldElement.fontsDirectory = null;
  MathfieldElement.soundsDirectory = null;
  if (body) return body;
  const el = document.createElement('div');
  const root = el.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${css}</style>${markup}`;
  start(root);
  return (body = el);
}

export default function Calculator({ onClose }: { onClose: () => void }) {
  const [pos, setPos] = useState(place);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);
  const [look, setLook] = useState(loadLook);
  const [custom, setCustom] = useState(false);
  const accent = colors.find(c => c[0] === look.color)?.[1] ?? colors[0][1];
  const paint = () => {
    if (!body) return;
    body.dataset.look = look.design;
    body.style.setProperty('--ca', accent);
    body.style.setProperty('--cr', shapes.find(s => s[0] === look.shape)?.[1] ?? '11px');
  };
  useEffect(() => {
    paint();
    try { localStorage.setItem(LOOK, JSON.stringify(look)); } catch { /* walang storage */ }
  }, [look]);
  const choose = (key: keyof Look, list: readonly (readonly [string, string])[], byValue = false) => (
    <div className="mw-calc-opts">{list.map(([a, b]) => {
      const value = a, label = byValue ? b : a;
      return <button key={a} type="button" aria-pressed={look[key] === value} onClick={() => setLook({ ...look, [key]: value })}>
        {key === 'color' && <i style={{ background: b }} />}{label}</button>;
    })}</div>
  );
  const box = useRef<HTMLDivElement>(null), slot = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number } | null>(null);

  // Fixed design size, shrunk only when the drawing area is smaller. Never over the header or toolbar.
  const fit = () => {
    const el = box.current;
    if (!el) return;
    const area = el.parentElement!;
    // Maliit na phone: hindi kasya sa drawing area, kaya sakupin ang buong screen para abot ang lahat ng button.
    const whole = area.clientHeight < HEIGHT * 0.75 + 46 && window.innerHeight >= 480;
    setFull(whole);
    if (whole) {
      const z = Math.min(1, (window.innerWidth - 8) / WIDTH, (window.innerHeight - 46) / HEIGHT);
      setScale(z); setHeight(HEIGHT * z);
      return;
    }
    const s = Math.min(1, (area.clientWidth - 8) / WIDTH, Math.max(0.75, (area.clientHeight - 46) / HEIGHT));
    const shown = Math.min(HEIGHT * s, area.clientHeight - 44);
    setScale(s); setHeight(shown);
    place = { x: Math.max(0, Math.min(place.x, area.clientWidth - WIDTH * s)), y: Math.max(0, Math.min(place.y, area.clientHeight - shown - 44)) };
    setPos(place);
  };
  useEffect(() => {
    let live = true;
    const watch = new ResizeObserver(fit);
    load().then(el => {
      if (!live) return;
      slot.current!.append(el);
      paint();
      watch.observe(box.current!.parentElement!);
      fit();
    }, () => live && setFailed(true));
    return () => { live = false; watch.disconnect(); window.mathVirtualKeyboard?.hide(); };
  }, []);

  const move = (e: RPointer) => {
    if (!grab.current) return;
    const area = box.current!.parentElement!;
    place = { x: Math.max(0, Math.min(e.clientX - grab.current.x, area.clientWidth - WIDTH * scale)), y: Math.max(0, Math.min(e.clientY - grab.current.y, area.clientHeight - height - 44)) };
    setPos(place);
  };

  return (
    <div className="mw-calc" data-look={look.design} ref={box} style={full ? { position: 'fixed', zIndex: 120, left: (window.innerWidth - WIDTH * scale) / 2, top: 0, width: WIDTH * scale } : { left: pos.x, top: pos.y, width: WIDTH * scale }} role="dialog" aria-label="Scientific calculator">
      <div className="mw-calc-bar" onPointerDown={e => {
        if (full || (e.target as HTMLElement).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
      }} onPointerMove={move} onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }}>
        <b><Mascot size={30} />JuanCalc</b>
        <button type="button" aria-label="Customize calculator" aria-pressed={custom} onClick={() => setCustom(!custom)}><Settings size={17} aria-hidden="true" /></button>
        <button type="button" aria-label="Close calculator" onClick={onClose}><X size={17} aria-hidden="true" /></button>
      </div>
      {custom && <div className="mw-calc-custom">
        <b>Design</b>{choose('design', designs, true)}
        <b>Color</b>{choose('color', colors)}
        <b>Button shape</b>{choose('shape', shapes)}
        <small>Angle and input settings are in the MODE button.</small>
        <button type="button" className="main" onClick={() => setCustom(false)}>Done</button>
      </div>}
      {failed && <p>The calculator could not load. Close it and try again.</p>}
      <div style={{ height, overflow: 'hidden auto' }}><div style={{ height: HEIGHT * scale, overflow: 'hidden' }}><div ref={slot} style={{ width: WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }} /></div></div>
    </div>
  );
}
