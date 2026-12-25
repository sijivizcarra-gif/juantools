import { Suspense, useEffect, useState } from 'react';
import Customize from './components/Customize';
import Mascot from './components/Mascot';
import { pages } from './nav';

const THEME_KEY = 'juantools-theme';
const loadTheme = (): boolean => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch { /* walang storage */ }
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
};

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [dark, setDark] = useState(loadTheme);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : '';
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch { /* walang storage */ }
  }, [dark]);

  const current = pages.find(p => '#' + p.key === hash) ?? pages[0];
  useEffect(() => { document.documentElement.dataset.page = current.key; }, [current.key]);
  const links = (small: boolean) => pages.map(p => (
    <a key={p.key} href={'#' + p.key} aria-current={p === current ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={p.icon} /></svg><span>{small ? p.short : p.label}</span>
    </a>
  ));
  const brand = <div className="brand"><Mascot size={40} />JuanTools</div>;

  return (
    <>
      <aside>{brand}<nav className="menu">{links(false)}</nav></aside>
      <div className="shell">
        <header className="top">{brand}<div className="actions"><Customize /><button type="button" aria-pressed={dark} onClick={() => setDark(!dark)}>{dark ? 'Light mode' : 'Dark mode'}</button></div></header>
        <main key={current.key} className="page-stage">
          <div className="heading wide">
            <div>
              <h1>{current.key === 'home' ? 'Mabuhay, Juan!' : current.label}</h1>
              <p>{current.sub}</p>
            </div>
          </div>
          <Suspense fallback={<div className="card wide muted" role="status">Loading…</div>}>
            <current.Page />
          </Suspense>
        </main>
      </div>
      <nav className="menu tabs">{links(true)}</nav>
    </>
  );
}
