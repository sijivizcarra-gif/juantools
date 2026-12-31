import Streak from './components/Streak';
import { Suspense, useCallback, useEffect, useState } from 'react';
import AppMenu from './components/AppMenu';
import { useUser } from './components/Auth';
import { useSync } from './lib/sync';
import { NameContext, firstName } from './lib/greeting';
import IntroSplash from './components/IntroSplash';
import './lib/pwa';
import InstallDialog from './components/InstallDialog';
import PermissionDialog from './components/PermissionDialog';
import FloatingTimer from './components/FloatingTimer';
import LimitPage from './components/LimitPage';
import WidgetPage from './components/WidgetPage';
import WidgetAsk from './components/WidgetAsk';
import Mascot from './components/Mascot';
import { deadlinePage, schedulePage, coffeePage, installPage, companionPage, mathPage, pages } from './nav';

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

const moreTileColors: Record<string, string> = {
  grades: 'var(--block-pink)',
  baon: 'var(--block-cream)',
  math: 'var(--block-lilac)',
  companion: 'var(--block-mint)',
  schedule: 'var(--block-lime)',
};

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [dark, setDark] = useState(loadTheme);
  const [showIntro, setShowIntro] = useState(shouldShowIntro);
  const [moreOpen, setMoreOpen] = useState(false);
  const [installDone, setInstallDone] = useState(false);
  const account = useUser();
  useSync(account.user?.email);
  const displayName = typeof account.user?.user_metadata?.display_name === 'string' ? account.user.user_metadata.display_name : '';

  const finishIntro = useCallback(() => {
    setShowIntro(false);
    try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* walang storage */ }
  }, []);

  useEffect(() => {
    const onChange = () => { setHash(location.hash); setMoreOpen(false); };
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreOpen(false); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [moreOpen]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : '';
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch { /* walang storage */ }
  }, [dark]);

  const extraPages = [mathPage, companionPage, schedulePage];
  const allPages = [...pages, ...extraPages, schedulePage];
  const dockPages = pages.slice(0, 4);
  const morePages = [pages[4], pages[5], mathPage, companionPage, schedulePage];
  const current = [...allPages, deadlinePage, coffeePage, installPage].find(p => '#' + p.key === hash.split('~')[0]) ?? pages[0];
  const isMoreActive = morePages.some(p => p.key === current.key);
  useEffect(() => { document.documentElement.dataset.page = current.key; }, [current.key]);

  const renderLink = (p: (typeof allPages)[number], small: boolean) => (
    <a key={p.key} href={'#' + p.key} aria-current={p === current ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={p.icon} /></svg><span>{small ? p.short : p.label}</span>
    </a>
  );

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
      <InstallDialog ready={!showIntro} onDone={() => setInstallDone(true)} />
      <PermissionDialog ready={!showIntro && installDone} />
      <aside>{brand}<nav className="menu" aria-label="Primary navigation">{allPages.map(p => renderLink(p, false))}</nav></aside>
      <div className="shell">
        <header className="top">{brand}<div className="actions"><a className="coffee-btn" href="#coffee" aria-label="Buy Juan a coffee" title="Buy Juan a coffee"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={coffeePage.icon} /></svg></a><AppMenu dark={dark} onDark={() => setDark(!dark)} {...account} /></div></header>
        <main key={current.key} className="page-stage">
          <div className="heading wide">
            <div>
              <h1>{current.key === 'home' ? `Mabuhay, ${firstName(displayName)}!` : current.label}</h1>
              <p>{current.sub}</p>
            </div>
          </div>
          <Suspense fallback={<div className="spinner page" role="status" aria-label="Loading" />}>
            <NameContext.Provider value={displayName}><current.Page /></NameContext.Provider>
          </Suspense>
        </main>
      </div>
      <nav className="menu tabs" aria-label="Mobile navigation">
        {dockPages.map(p => renderLink(p, true))}
        <button
          type="button"
          className="tab-more"
          aria-expanded={moreOpen}
          aria-controls="mobile-more-sheet"
          data-active={isMoreActive || moreOpen || undefined}
          onClick={() => setMoreOpen(!moreOpen)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="4" width="6" height="6" rx="1.5" />
            <rect x="14" y="4" width="6" height="6" rx="1.5" />
            <rect x="4" y="14" width="6" height="6" rx="1.5" />
            <rect x="14" y="14" width="6" height="6" rx="1.5" />
          </svg>
          <span>More</span>
        </button>
      </nav>
      {moreOpen && (
        <div
          id="mobile-more-sheet"
          className="more-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="More tools"
          onClick={e => { if (e.target === e.currentTarget) setMoreOpen(false); }}
        >
          <section className="more-sheet">
            <div className="more-handle" aria-hidden="true" />
            <div className="more-head">
              <h2>More tools</h2>
              <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setMoreOpen(false)}>✕</button>
            </div>
            <div className="more-grid">
              {morePages.map(p => (
                <a
                  key={p.key}
                  href={'#' + p.key}
                  className="more-tile"
                  style={{ background: moreTileColors[p.key] ?? 'var(--soft)' }}
                  aria-current={p === current ? 'page' : undefined}
                  onClick={() => setMoreOpen(false)}
                >
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={p.icon} /></svg>
                  <b>{p.label}</b>
                  <small>{p.sub}</small>
                </a>
              ))}
            </div>
          </section>
        </div>
      )}
      <WidgetPage />
      <Streak signedIn={!!account.user} />
      <LimitPage />
      <WidgetAsk ready={!showIntro && installDone && current.key === 'home'} />
      <FloatingTimer hidden={current.key === 'focus' || showIntro || moreOpen} />
    </>
  );
}
