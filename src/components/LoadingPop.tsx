import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Mascot from './Mascot';

/** Loading pop-up. `done` = totoong bahagi na tapos (0 hanggang 1); sa pagitan, tantiya ayon sa oras. */
export default function LoadingPop({ message, done }: { message: string; done: number }) {
  const [sec, setSec] = useState(0);
  useEffect(() => { const t = setInterval(() => setSec(s => s + 0.5), 500); return () => clearInterval(t); }, []);
  const percent = Math.round(Math.min(95, Math.max(done * 95, 90 * (1 - Math.exp(-sec / 20)))));
  return createPortal(
    <div className="gen-pop" role="dialog" aria-modal="true" aria-label="Generating">
      <section>
        <Mascot size={72} mood="thinking" />
        <b>{percent}%</b>
        <div className="gen-bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${percent}%` }} /></div>
        <p role="status">{message}</p>
        <small>{Math.floor(sec)} seconds. Keep this screen open.</small>
      </section>
    </div>, document.body);
}
