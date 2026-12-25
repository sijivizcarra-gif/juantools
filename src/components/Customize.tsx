import { useEffect, useState } from 'react';

const templates = [['classic', 'Classic'], ['peach', 'Clean Peach'], ['game', 'Game Show']];
const colors = [['', 'Default'], ['#1d63b8', 'Blue'], ['#0f766e', 'Green'], ['#b0306a', 'Pink'], ['#a8431a', 'Orange']];
type Look = { template: string; color: string };
const KEY = 'juantools-look';
const base: Look = { template: 'classic', color: '' };
const load = (): Look => { try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; } };

export default function Customize() {
  const [saved, setSaved] = useState(load);
  const [draft, setDraft] = useState<Look>();
  const look = draft ?? saved;
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.template = look.template;
    root.toggleAttribute('data-accent', !!look.color);
    root.style.setProperty('--accent', look.color);
  }, [look.template, look.color]);
  const apply = () => {
    setSaved(look); setDraft(undefined);
    try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* walang storage */ }
  };

  return (
    <>
      <button onClick={() => setDraft(saved)}>🎨 Customize</button>
      {draft && (
        <div className="custom" role="dialog" aria-modal="true" aria-label="Customize design">
          <section className="card">
            <h2>Template</h2>
            <div className="row">{templates.map(([id, name]) => <button key={id} aria-pressed={draft.template === id} onClick={() => setDraft({ ...draft, template: id })}>{name}</button>)}</div>
            <h2>Color</h2>
            <div className="row">{colors.map(([c, name]) => <button key={name} aria-pressed={draft.color === c} onClick={() => setDraft({ ...draft, color: c })}>{c && <span className="dot" style={{ background: c }} />}{name}</button>)}</div>
            <h2>Preview</h2>
            <div className="preview" inert>
              <div className="card"><b>Sample question?</b><div className="qbar"><i style={{ width: '40%' }} /></div>
                <div className="recall"><button className="opt"><i>A</i><span>First choice</span></button><button className="opt"><i>B</i><span>Second choice</span></button></div>
                <button className="main">Next</button>
              </div>
            </div>
            <div className="row">
              <button className="main" onClick={apply}>Apply</button>
              <button onClick={() => setDraft(undefined)}>Cancel</button>
              <button onClick={() => setDraft(base)}>Reset</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
