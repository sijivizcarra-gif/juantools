import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import { image } from './files';
import type { Photo } from './model';

type Box = Photo['crop'];
const MIN = 0.1;

/** Drag the corners, or the box itself. The stored picture is never cut, so a crop can be changed or undone later. */
export default function Crop({ photo, onDone, onClose }: { photo: Photo; onDone: (crop: Box, ratio: number) => void; onClose: () => void }) {
  const [img, setImg] = useState<HTMLImageElement>();
  const [src, setSrc] = useState('');
  const [box, setBox] = useState<Box>(photo.crop);
  const drag = useRef<{ x: number; y: number; from: Box; corner: string } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    void image(photo.id).then(found => {
      if (!live || !found) return;
      const canvas = document.createElement('canvas');
      canvas.width = found.naturalWidth; canvas.height = found.naturalHeight;
      canvas.getContext('2d')!.drawImage(found, 0, 0);
      setImg(found); setSrc(canvas.toDataURL('image/jpeg', 0.9));
    });
    return () => { live = false; };
  }, [photo.id]);
  const down = (corner: string) => (e: RPointer) => {
    e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, from: box, corner };
  };
  const move = (e: RPointer) => {
    const d = drag.current, r = frame.current?.getBoundingClientRect();
    if (!d || !r) return;
    const dx = (e.clientX - d.x) / r.width, dy = (e.clientY - d.y) / r.height;
    let [left, top, right, bottom] = d.from;
    if (!d.corner) {
      const mx = Math.max(-left, Math.min(1 - right, dx)), my = Math.max(-top, Math.min(1 - bottom, dy));
      setBox([left + mx, top + my, right + mx, bottom + my]); return;
    }
    if (d.corner[1] === 'l') left = Math.max(0, Math.min(right - MIN, left + dx)); else right = Math.min(1, Math.max(left + MIN, right + dx));
    if (d.corner[0] === 't') top = Math.max(0, Math.min(bottom - MIN, top + dy)); else bottom = Math.min(1, Math.max(top + MIN, bottom + dy));
    setBox([left, top, right, bottom]);
  };
  const up = () => { drag.current = null; };
  const pct = (v: number) => v * 100 + '%';
  return <section className="mw-crop" role="dialog" aria-label="Crop photo">
    <div className="mw-crop-area">
      {img && src ? <div className="mw-crop-frame" ref={frame} style={{ width: `min(100%, ${(60 * img.naturalWidth / img.naturalHeight).toFixed(2)}vh)` }}>
        <img src={src} alt="" draggable={false} />
        <div className="mw-crop-box" style={{ left: pct(box[0]), top: pct(box[1]), width: pct(box[2] - box[0]), height: pct(box[3] - box[1]) }} onPointerDown={down('')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {['tl', 'tr', 'bl', 'br'].map(k => <span key={k} data-corner={k} onPointerDown={down(k)} />)}
        </div>
      </div> : <div className="spinner" role="status" aria-label="Loading" />}
    </div>
    <div className="mw-crop-bar">
      <button type="button" onClick={onClose}>Cancel</button>
      <button type="button" onClick={() => setBox([0, 0, 1, 1])}>Whole photo</button>
      <button type="button" className="main" disabled={!img} onClick={() => onDone(box, img!.naturalHeight / img!.naturalWidth)}>Crop</button>
    </div>
  </section>;
}
