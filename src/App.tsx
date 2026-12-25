import { useEffect, useState } from 'react';
import Customize from './components/Customize';
import Mascot from './components/Mascot';
import { pages } from './nav';

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : ''; }, [dark]);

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
        <header className="top">{brand}<div className="actions"><Customize /><button type="button" onClick={() => setDark(!dark)}>{dark ? 'Light mode' : 'Dark mode'}</button></div></header>
        <main>
          <div className="heading wide">
            
            <div><h1>{current.key === 'home' ? 'Mabuhay, Juan!' : current.label}</h1>
            <p>{current.sub}</p></div>
          </div>
          <current.Page />
        </main>
      </div>
      <nav className="menu tabs">{links(true)}</nav>
    </>
  );
}
