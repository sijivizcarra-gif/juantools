import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import { drawItem, drawPage } from './draw';
import { image } from './files';
import Icon from './icons';
import { recognize, type Snap } from './shape';
import { bounds, extent, hits, inside, lassoed, move, type Item, type Page, type ShapeKind } from './model';

export type Tool = 'pen' | 'hi' | 'eraser' | 'lasso' | 'text' | 'shape' | 'hand';
type Props = { page: Page; tool: Tool; color: string; size: number; shape: ShapeKind; finger: boolean; onPen: () => void; onChange: (items: Item[], via?: Item[]) => void };
type Gesture = { id: number; kind: 'draw' | 'erase' | 'lasso' | 'move' | 'pan' | 'text'; x: number; y: number; sx: number; sy: number; item?: Item; poly?: number[]; items?: Item[]; dx: number; dy: number; snap?: Snap };

export default function Board(props: Props) {
  const { page } = props;
  const box = useRef<HTMLDivElement>(null), base = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null);
  const view = useRef({ s: 1, x: 0, y: 0 }), gesture = useRef<Gesture | null>(null), frame = useRef(0);
  const touches = useRef(new Map<number, [number, number]>()), penAt = useRef(0), penDown = useRef(false);
  const bg = useRef<HTMLImageElement | undefined>(undefined);
  const hold = useRef(0), label = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [typing, setTyping] = useState<{ x: number; y: number; value: string; index: number } | null>(null);
  const latest = useRef({ props, selected });
  latest.current = { props, selected };

  const paint = () => {
    frame.current = 0;
    const g = gesture.current, { s, x, y } = view.current, dpr = devicePixelRatio || 1;
    const { props: { page }, selected } = latest.current;
    for (const canvas of [base.current, top.current]) {
      if (!canvas) return;
      const c = canvas.getContext('2d')!;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(dpr * s, 0, 0, dpr * s, dpr * x, dpr * y);
    }
    const under = base.current!.getContext('2d')!, over = top.current!.getContext('2d')!;
    const moving = g?.kind === 'move';
    const items = g?.kind === 'erase' ? g.items! : g?.snap ? page.items.slice(0, page.items.length - g.snap.used)
      : page.items.map((i, k) => (moving && selected.includes(k) ? move(i, g.dx, g.dy) : i));
    if (label.current) label.current.textContent = `${Math.round(s * 100)}%`;
    const w = base.current!.width / dpr, h = base.current!.height / dpr;
    drawPage(under, { ...page, items }, bg.current, [-x / s, -y / s, (w - x) / s, (h - y) / s]);
    if (g?.snap) g.snap.items.forEach(i => drawItem(over, i));
    else if (g?.item) drawItem(over, g.item);
    over.strokeStyle = '#6353e5'; over.lineWidth = 1.5 / s; over.setLineDash([6 / s, 4 / s]);
    if (g?.poly) { over.beginPath(); for (let k = 0; k < g.poly.length; k += 2) over.lineTo(g.poly[k]!, g.poly[k + 1]!); over.stroke(); }
    for (const k of selected) if (items[k]) {
      const [a, b, c, d] = bounds(items[k]!);
      over.strokeRect(a - 6, b - 6, c - a + 12, d - b + 12);
    }
  };
  const redraw = () => { frame.current ||= requestAnimationFrame(paint); };
  // Opening a page fits its width; the Fit button also fits its height.
  const fit = (whole: boolean) => {
    const el = box.current!, [x1, y1, x2, y2] = extent(latest.current.props.page);
    const s = Math.min(el.clientWidth / (x2 - x1 + 24), whole ? el.clientHeight / (y2 - y1 + 24) : 1.5, 1.5);
    view.current = { s, x: (el.clientWidth - (x2 - x1) * s) / 2 - x1 * s, y: 12 - y1 * s };
    redraw();
  };
  // Holding the pen still at the end of a stroke turns it into a clean shape or symbol.
  const wait = () => {
    clearTimeout(hold.current);
    hold.current = window.setTimeout(() => {
      const g = gesture.current;
      if (g?.kind !== 'draw' || g.item?.t !== 'stroke' || g.item.hi) return;
      g.snap = recognize(g.item, latest.current.props.page.items, view.current.s) ?? undefined;
      if (g.snap) { navigator.vibrate?.(15); redraw(); }
    }, 600);
  };
  useEffect(() => {
    const el = box.current!;
    const resize = new ResizeObserver(() => {
      const dpr = devicePixelRatio || 1;
      for (const c of [base.current!, top.current!]) { c.width = el.clientWidth * dpr; c.height = el.clientHeight * dpr; }
      redraw();
    });
    resize.observe(el);
    return () => { clearTimeout(hold.current); resize.disconnect(); cancelAnimationFrame(frame.current); frame.current = 0; };
  }, []);
  useEffect(() => {
    let live = true;
    gesture.current = null; setSelected([]); setTyping(null); bg.current = undefined; fit(false);
    if (page.bg) void image(page.bg).then(img => { if (live) { bg.current = img; redraw(); } });
    return () => { live = false; };
  }, [page.id]);
  useEffect(() => { redraw(); });
  useEffect(() => { commitText(); setSelected([]); }, [props.tool]);

  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const world = (sx: number, sy: number): [number, number] => [(sx - view.current.x) / view.current.s, (sy - view.current.y) / view.current.s];
  const zoom = (factor: number, cx: number, cy: number) => {
    const v = view.current, s = Math.max(0.05, Math.min(6, v.s * factor));
    view.current = { s, x: cx - (cx - v.x) * s / v.s, y: cy - (cy - v.y) * s / v.s };
    redraw();
  };
  const commitText = () => {
    if (!typing) return;
    const value = typing.value.trimEnd(), old = page.items[typing.index];
    setTyping(null);
    if (old?.t === 'text') {
      if (value !== old.text) props.onChange(value ? page.items.map(i => (i === old ? { ...old, text: value } : i)) : page.items.filter(i => i !== old));
    } else if (value) props.onChange([...page.items, { t: 'text', text: value, color: props.color, size: 14 + props.size * 2, pts: [typing.x, typing.y] }]);
  };

  const down = (e: RPointer) => {
    const [sx, sy] = local(e), [x, y] = world(sx, sy), { tool, color, size, shape, finger } = props;
    if (e.pointerType === 'pen') {
      penDown.current = true; props.onPen();
      touches.current.clear(); gesture.current = null;
    } else if (e.pointerType === 'touch') {
      if (penDown.current || Date.now() - penAt.current < 400) return; // palm rejection
      touches.current.set(e.pointerId, [sx, sy]);
      if (touches.current.size > 1) { gesture.current = null; redraw(); return; } // second finger: zoom instead
    }
    if (gesture.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const g: Gesture = { id: e.pointerId, kind: 'pan', x, y, sx, sy, dx: 0, dy: 0 };
    const panOnly = tool === 'hand' || e.button === 1 || (e.pointerType === 'touch' && !finger);
    if (!panOnly) {
      if (tool === 'pen' || tool === 'hi') { g.kind = 'draw'; g.item = { t: 'stroke', hi: tool === 'hi', color, size, pts: [x, y, e.pressure || 0.5] }; }
      else if (tool === 'shape') { g.kind = 'draw'; g.item = { t: 'shape', kind: shape, color, size, pts: [x, y, x, y] }; }
      else if (tool === 'eraser') { g.kind = 'erase'; g.items = page.items.filter(i => !hits(i, x, y, 10 / view.current.s)); }
      else if (tool === 'text') g.kind = 'text';
      else {
        const box = selected.map(k => bounds(page.items[k]!)).find(([a, b, c, d]) => inside(x, y, [a - 12, b - 12, c + 12, b - 12, c + 12, d + 12, a - 12, d + 12]));
        if (box) g.kind = 'move'; else { g.kind = 'lasso'; g.poly = [x, y]; setSelected([]); }
      }
    }
    gesture.current = g;
    if (tool === 'pen' && g.kind === 'draw') { g.sx = sx; g.sy = sy; wait(); }
    redraw();
  };
  const drag = (e: RPointer) => {
    const [sx, sy] = local(e);
    if (e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      const before = [...touches.current.values()];
      touches.current.set(e.pointerId, [sx, sy]);
      if (before.length > 1) {
        const after = [...touches.current.values()];
        const mid = (p: [number, number][]) => [(p[0]![0] + p[1]![0]) / 2, (p[0]![1] + p[1]![1]) / 2] as const;
        const span = (p: [number, number][]) => Math.hypot(p[0]![0] - p[1]![0], p[0]![1] - p[1]![1]) || 1;
        const a = mid(before), b = mid(after);
        view.current.x += b[0] - a[0]; view.current.y += b[1] - a[1];
        zoom(span(after) / span(before), b[0], b[1]);
        return;
      }
    }
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const [x, y] = world(sx, sy);
    if (g.kind === 'pan') { view.current.x += sx - g.sx; view.current.y += sy - g.sy; g.sx = sx; g.sy = sy; }
    else if (g.kind === 'move') { g.dx = x - g.x; g.dy = y - g.y; }
    else if (g.kind === 'lasso') g.poly!.push(x, y);
    else if (g.kind === 'erase') g.items = g.items!.filter(i => !hits(i, x, y, 10 / view.current.s));
    else if (g.item?.t === 'shape') g.item.pts = [g.x, g.y, x, y];
    else if (g.item?.t === 'stroke') {
      // All in-between pen samples, so fast writing stays smooth.
      const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const ev of all.length ? all : [e.nativeEvent]) g.item.pts.push(...world(...local(ev)), ev.pressure || 0.5);
      // Real movement (not hand shake) restarts the hold and drops the preview.
      if (!g.item.hi && Math.hypot(sx - g.sx, sy - g.sy) > 6) { g.sx = sx; g.sy = sy; g.snap = undefined; wait(); }
    }
    redraw();
  };
  const up = (e: RPointer) => {
    if (e.pointerType === 'pen') { penDown.current = false; penAt.current = Date.now(); }
    touches.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    clearTimeout(hold.current);
    const cancelled = e.type === 'pointercancel';
    if (!cancelled) {
      if (g.snap) props.onChange([...page.items.slice(0, page.items.length - g.snap.used), ...g.snap.items], [...page.items, g.item!]);
      else if (g.kind === 'draw' && !(g.item!.t === 'shape' && Math.hypot(g.item!.pts[2]! - g.x, g.item!.pts[3]! - g.y) < 4)) props.onChange([...page.items, g.item!]);
      if (g.kind === 'erase' && g.items!.length !== page.items.length) props.onChange(g.items!);
      if (g.kind === 'lasso') setSelected(lassoed(page.items, g.poly!));
      if (g.kind === 'move' && (g.dx || g.dy)) props.onChange(page.items.map((i, k) => (selected.includes(k) ? move(i, g.dx, g.dy) : i)));
      if (g.kind === 'text') {
        const index = page.items.findIndex(i => i.t === 'text' && hits(i, g.x, g.y, 4)), old = page.items[index];
        setTyping(old?.t === 'text' ? { x: old.pts[0]!, y: old.pts[1]!, value: old.text, index } : { x: g.x, y: g.y, value: '', index: -1 });
      }
    }
    redraw();
  };
  // Undo or redo can change the items under a selection.
  useEffect(() => { setSelected(s => s.filter(k => k < page.items.length)); }, [page.items.length]);
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey) zoom(Math.exp(-e.deltaY / 200), ...local(e));
      else { view.current.x -= e.deltaX; view.current.y -= e.deltaY; redraw(); }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  return (
    <div className="mw-board" ref={box}>
      <canvas ref={base} />
      <canvas ref={top} aria-label="Drawing paper" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()} />
      {typing && <div className="mw-typing">
        <textarea autoFocus aria-label="Text on the page" rows={3} value={typing.value} onChange={e => setTyping({ ...typing, value: e.target.value })} />
        <button type="button" onClick={commitText}>Done</button>
      </div>}
      <div className="mw-float">
        {selected.length > 0 && <>
          <button type="button" onClick={() => { props.onChange([...page.items, ...selected.map(k => move(page.items[k]!, 24, 24))]); setSelected([]); }}>Duplicate</button>
          <button type="button" onClick={() => { props.onChange(page.items.filter((_, k) => !selected.includes(k))); setSelected([]); }}>Delete</button>
        </>}
        <button type="button" ref={label} title="Reset zoom to 100%" onClick={() => zoom(1 / view.current.s, box.current!.clientWidth / 2, box.current!.clientHeight / 2)} />
        <button type="button" aria-label="Fit page" onClick={() => fit(true)}><Icon name="fit" /></button>
      </div>
    </div>
  );
}
