import { Suspense, useCallback, useEffect, useState } from 'react';
import Customize from './components/Customize';
import IntroSplash from './components/IntroSplash';
import FloatingTimer from './components/FloatingTimer';
import Mascot from './components/Mascot';
import { companionPage, mathPage, pages } from './nav';

const THEME_KEY = 'juantools-theme';
const INTRO_KEY = 'juantools-intro-seen';

const loadTheme = (): boolean => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch { /* walang storage */ }
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
};

const shouldShowIntro = (): boolean => {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    if (sessionStorage.getItem(INTRO_KEY) === '1') return false;
  } catch { /* walang storage */ }
  return true;
};

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [dark, setDark] = useState(loadTheme);
  const [showIntro, setShowIntro] = useState(shouldShowIntro);

  const finishIntro = useCallback(() => {
    setShowIntro(false);
    try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* walang storage */ }
  }, []);

  useEffect(() => {
    const onChange = () => setHash(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : '';
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch { /* walang storage */ }
  }, [dark]);

  const extraPages = [mathPage, companionPage];
  const current = [...pages, ...extraPages].find(p => '#' + p.key === hash) ?? pages[0];
  useEffect(() => { document.documentElement.dataset.page = current.key; }, [current.key]);
  const links = (small: boolean) => (small ? pages : [...pages, ...extraPages]).map(p => (
    <a key={p.key} href={'#' + p.key} aria-current={p === current ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={p.icon} /></svg><span>{small ? p.short : p.label}</span>
    </a>
  ));
  const brand = (
    <button
      type="button"
      className="brand"
      title="Replay intro"
      aria-label="JuanTools — Replay intro"
      onClick={() => setShowIntro(true)}
    >
      <Mascot size={40} /><span>JuanTools</span>
    </button>
  );

  return (
    <>
      {showIntro && <IntroSplash onDone={finishIntro} />}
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
          <Suspense fallback={<div className="spinner page" role="status" aria-label="Loading" />}>
            <current.Page />
          </Suspense>
        </main>
      </div>
      <nav className="menu tabs">{links(true)}</nav>
      <FloatingTimer hidden={current.key === 'focus' || showIntro} />
    </>
  );
}
