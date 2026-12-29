import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Mascot from './Mascot';
import { WIDGET_PAGE, addWidget, isAndroid, type Pin } from '../lib/widget';

export const WIDGET_ASK = 'juantools-widget-choose';
const ASKED = 'juantools-widget-asked';
const choices: [Pin, string, string][] = [['tasks', 'Tasks widget', 'Deadlines, tasks and goals'], ['cal', 'Calendar widget', 'Your calendar notes']];
const seen = () => { try { return !!(localStorage.getItem(ASKED) || localStorage.getItem('juantools-widget-ready')); } catch { return true; } };

/** Isang tanong pagpasok (Android lang): anong widget ang idadagdag. */
export default function WidgetAsk({ ready }: { ready: boolean }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Pin[]>(['tasks', 'cal']);
  // Isang widget lang ang kayang i-pin ng Android sa isang tap, kaya may pangalawang hakbang.
  const [next, setNext] = useState<Pin | null>(null);

  // Nagtatago habang bukas ang install page.
  const [paged, setPaged] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setPaged((e as CustomEvent<boolean>).detail);
    addEventListener(WIDGET_PAGE, on);
    return () => removeEventListener(WIDGET_PAGE, on);
  }, []);

  useEffect(() => {
    const choose = () => { setPicked(['tasks', 'cal']); setNext(null); setOpen(true); };
    addEventListener(WIDGET_ASK, choose);
    return () => removeEventListener(WIDGET_ASK, choose);
  }, []);

  useEffect(() => {
    if (!ready || !isAndroid() || seen()) return;
    let quiet = 0;
    // Hintayin munang matapos ang install at permission pop-up.
    const id = window.setInterval(() => {
      quiet = document.querySelector('dialog[open], .wpage') ? 0 : quiet + 1;
      if (quiet >= 2) { clearInterval(id); setOpen(true); }
    }, 800);
    return () => clearInterval(id);
  }, [ready]);

  if (!open || paged) return null;
  const close = () => { try { localStorage.setItem(ASKED, '1'); } catch { /* walang storage */ } setOpen(false); setNext(null); };
  const add = () => {
    const [first, second] = picked;
    if (!first) return;
    if (second) { setNext(second); try { localStorage.setItem(ASKED, '1'); } catch { /* walang storage */ } } else close();
    addWidget(first);
  };

  return createPortal(
    <div className="wask" role="dialog" aria-modal="true" aria-labelledby="wask-title">
      <div className="wask-card">
        <header>
          <Mascot size={72} />
          <div>
            <h2 id="wask-title">{next ? 'One more widget' : 'Keep your day on your home screen'}</h2>
            <p>{next ? 'Add it when you are back from the first one.' : 'Pick the widgets you want.'}</p>
          </div>
        </header>
        <div className="wask-body">
          {!next && choices.map(([pin, title, text]) => (
            <label key={pin} className={picked.includes(pin) ? 'on' : ''}>
              <span><b>{title}</b><small>{text}</small></span>
              <input type="checkbox" checked={picked.includes(pin)} onChange={e => setPicked(choices.map(c => c[0]).filter(p => (p === pin ? e.target.checked : picked.includes(p))))} />
            </label>
          ))}
          {next
            ? <button type="button" className="main" onClick={() => { close(); addWidget(next); }}>Add {next === 'cal' ? 'calendar' : 'tasks'} widget</button>
            : <button type="button" className="main" disabled={!picked.length} onClick={add}>{picked.length > 1 ? 'Add widgets' : 'Add widget'}</button>}
          <button type="button" onClick={close}>Not now</button>
        </div>
      </div>
    </div>, document.body
  );
}
