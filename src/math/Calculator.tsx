// The JuanCalc calculator in a floating window. A shadow root keeps its styles and the app's styles apart.
import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';

// One fixed size, like a real calculator. Long menus scroll inside it.
const WIDTH = 320, HEIGHT = 580;
let place = { x: 4, y: 9999 }; // starts at the bottom left, clamped into view
// Kept after closing, so the screen and memory are still there when it is opened again.
let body: HTMLDivElement | undefined;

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
    <div className="mw-calc" ref={box} style={full ? { position: 'fixed', zIndex: 120, left: (window.innerWidth - WIDTH * scale) / 2, top: 0, width: WIDTH * scale } : { left: pos.x, top: pos.y, width: WIDTH * scale }} role="dialog" aria-label="Scientific calculator">
      <div className="mw-calc-bar" onPointerDown={e => {
        if (full || (e.target as HTMLElement).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
      }} onPointerMove={move} onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }}>
        <b><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" /><path d="M6 8h4M8 6v4M14 8h4M6.500 14.500l3 3M9.500 14.500l-3 3M14 15h4M14 18h4" /></svg>Juan<span>Calc</span></b>
        <button type="button" aria-label="Angle and input settings" onClick={() => body?.shadowRoot?.getElementById('gear')?.click()}>⚙</button>
        <button type="button" aria-label="Close calculator" onClick={onClose}>×</button>
      </div>
      {failed && <p>The calculator could not load. Close it and try again.</p>}
      <div style={{ height, overflow: 'hidden auto' }}><div style={{ height: HEIGHT * scale, overflow: 'hidden' }}><div ref={slot} style={{ width: WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }} /></div></div>
    </div>
  );
}
