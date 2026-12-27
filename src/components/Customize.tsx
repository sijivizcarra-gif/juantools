import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { DOWNLOAD, isAndroid, widgetLink } from '../lib/widget';
import { play, timer, tones, useTimer, type Tone } from '../lib/timer';

const colors = [['', 'Default'], ['#1d63b8', 'Blue'], ['#0f766e', 'Green'], ['#b0306a', 'Pink'], ['#a8431a', 'Orange']];
type Look = { color: string };
const KEY = 'juantools-look';
const base: Look = { color: '' };
const load = (): Look => { try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; } };

export default function Customize() {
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
            <h2>Color</h2>
            <div className="row">{colors.map(([c, name]) => <button type="button" key={name} aria-pressed={draft.color === c} onClick={() => setDraft({ ...draft, color: c })}>{c && <span className="dot" style={{ background: c }} />}{name}</button>)}</div>
            <h2>Timer sound</h2>
            <div className="row">{(Object.keys(tones) as Tone[]).map(k => <button type="button" key={k} aria-pressed={sound === k} onClick={() => { setSound(k); play(k); }}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
            <h2>Preview</h2>
            <div className="preview" inert>
              <div className="card"><b>Sample question?</b>
                <div className="recall"><button type="button" className="opt"><i>A</i><span>First choice</span></button><button type="button" className="opt"><i>B</i><span>Second choice</span></button></div>
                <button type="button" className="main">Next</button>
              </div>
            </div>
            {isAndroid() && <>
              <h2>Home screen widget</h2>
              <div className="row"><button type="button" onClick={() => { location.href = widgetLink(); }}>Update widget</button></div>
              <p>Shows deadlines, tasks and goals. <a href={DOWNLOAD} target="_blank" rel="noreferrer">Get the widget app</a></p>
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
