import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Mascot from './Mascot';
import { DOWNLOAD, HELP, WIDGET_EVENT, WIDGET_PAGE, rememberWidget, widgetLink, type Pin } from '../lib/widget';

const steps = [
  ['Install the widget app', 'It downloads from GitHub. If Android asks, allow your browser to install it.'],
  ['Come back here', 'Tap “I installed it” below.'],
  ['Tap Add', 'Android places the widget on your home screen.'],
];

/** Paliwanag muna bago mag-download ng widget app. */
export default function WidgetPage() {
  const [pin, setPin] = useState<Pin | null>(null);

  useEffect(() => {
    const show = (e: Event) => setPin((e as CustomEvent<Pin>).detail);
    addEventListener(WIDGET_EVENT, show);
    // Dito bumabalik ang Android kapag wala pang widget app.
    const help = () => {
      if (!location.hash.endsWith(HELP)) return;
      history.replaceState(null, '', location.hash.slice(0, -HELP.length));
      rememberWidget(false);
      setPin('tasks');
    };
    help();
    addEventListener('hashchange', help);
    return () => { removeEventListener(WIDGET_EVENT, show); removeEventListener('hashchange', help); };
  }, []);

  useEffect(() => { dispatchEvent(new CustomEvent(WIDGET_PAGE, { detail: !!pin })); }, [pin]);

  useEffect(() => {
    if (!pin) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPin(null); };
    // Ang pagbalik mula sa widget link ay hindi paglipat ng page.
    const close = (e: Event) => { if (!(e as HashChangeEvent).newURL?.endsWith(HELP)) setPin(null); };
    addEventListener('keydown', onKey);
    addEventListener('hashchange', close);
    return () => { removeEventListener('keydown', onKey); removeEventListener('hashchange', close); };
  }, [pin]);

  if (!pin) return null;
  const add = () => { rememberWidget(true); setPin(null); location.href = widgetLink(pin); };

  return createPortal(
    <div className="wpage" role="dialog" aria-modal="true" aria-labelledby="wpage-title">
      <div className="wpage-body">
        <button type="button" className="wpage-close" aria-label="Close" onClick={() => setPin(null)}>✕</button>
        <header className="wpage-hero">
          <Mascot size={56} />
          <h1 id="wpage-title">Your day, on your home screen</h1>
          <p>See deadlines, tasks, goals and your calendar without opening JuanTools.</p>
          <div className="wpage-demo" aria-hidden="true">
            <b>Juan<span>Tools</span></b>
            <div className="wpage-due"><strong>3</strong> days · Lab report</div>
            <div className="wpage-task">Read Chapter 3</div>
            <div className="wpage-task">Practice math quiz</div>
          </div>
        </header>
        <ol className="wpage-steps">
          {steps.map(([title, text]) => <li key={title}><b>{title}</b><span>{text}</span></li>)}
        </ol>
        <p className="wpage-note">Android only. The widget shows the data you last sent from JuanTools, and it stays on your phone.</p>
      </div>
      <footer className="wpage-actions">
        <a className="wpage-go" href={DOWNLOAD}>Install widget app</a>
        <button type="button" onClick={add}>I installed it, add widget</button>
        <button type="button" className="wpage-later" onClick={() => setPin(null)}>Not now</button>
      </footer>
    </div>, document.body
  );
}
