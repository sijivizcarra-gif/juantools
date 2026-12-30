import { WIDGET_ASK } from './WidgetAsk';
import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { addWidget, isAndroid, showWidgetPage } from '../lib/widget';
import { play, timer, tones, useTimer, type Tone } from '../lib/timer';
import { isInstalled } from '../lib/pwa';
import Wardrobe from './Wardrobe';

const colors = [['', 'Default'], ['#1d63b8', 'Blue'], ['#0f766e', 'Green'], ['#b0306a', 'Pink'], ['#a8431a', 'Orange']];
type Look = { color: string };
const KEY = 'juantools-look';
const base: Look = { color: '' };
const load = (): Look => { try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; } };

export default function Customize({ signedIn = false }: { signedIn?: boolean }) {
  const [saved, setSaved] = useState(load);
  const [draft, setDraft] = useState<Look>();
  const look = draft ?? saved;
  const { tone } = useTimer();
  const [sound, setSound] = useState<Tone>(tone);
  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute('data-accent', !!look.color);
    root.style.setProperty('--accent', look.color);
  }, [look.color]);
  const apply = () => {
    setSaved(look); setDraft(undefined); timer.tone(sound);
    try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* walang storage */ }
  };

  return (
    <>
      <button type="button" aria-expanded={!!draft} aria-controls="customize-panel" onClick={() => { setDraft(saved); setSound(tone); }}>Customize</button>
      {draft && createPortal(
        <div id="customize-panel" className="custom" role="dialog" aria-modal="true" aria-label="Customize design">
          <section className="card">
            <h2>Si Juan mo</h2>
            {signedIn ? <Wardrobe preview /> : <p>Mag-log in at mag-streak para mabihisan si Juan. <button type="button" onClick={() => { setDraft(undefined); dispatchEvent(new Event('juantools-login')); }}>Log in</button></p>}
            <h2>Color</h2>
            <div className="row">{colors.map(([c, name]) => <button type="button" key={name} aria-pressed={draft.color === c} onClick={() => setDraft({ ...draft, color: c })}>{c && <span className="dot" style={{ background: c }} />}{name}</button>)}</div>
            <h2>Timer sound</h2>
            <div className="row">{(Object.keys(tones) as Tone[]).map(k => <button type="button" key={k} aria-pressed={sound === k} onClick={() => { setSound(k); play(k); }}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
            {!isInstalled() && <>
              <h2>Install app</h2>
              <div className="row"><button type="button" onClick={() => { setDraft(undefined); location.hash = 'install'; dispatchEvent(new Event('hashchange')); }}>Install JuanTools</button></div>
            </>}
            {isAndroid() && <>
              <h2>Home screen widget</h2>
              <div className="row"><button type="button" onClick={() => addWidget()}>Update widget</button><button type="button" onClick={() => { setDraft(undefined); dispatchEvent(new Event(WIDGET_ASK)); }}>Add widgets</button></div>
              <p>Shows deadlines, tasks and goals. <button type="button" onClick={() => showWidgetPage()}>How to get the widget</button></p>
            </>}
            <div className="row">
              <button type="button" className="main" onClick={apply}>Apply</button>
              <button type="button" onClick={() => setDraft(undefined)}>Cancel</button>
              <button type="button" onClick={() => { setDraft(base); setSound('bell'); }}>Reset</button>
            </div>
          </section>
        </div>, document.body
      )}
    </>
  );
}
