import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Customize from './Customize';
import Auth, { useUser } from './Auth';
import Mascot from './Mascot';
import ReportPage from './ReportPage';

type Props = { dark: boolean; onDark: () => void } & ReturnType<typeof useUser>;

/** Iisang menu para sa settings, privacy at info. */
export default function AppMenu({ dark, onDark, user, setUser, logout }: Props) {
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [report, setReport] = useState(false);
  const closeAuth = useCallback(() => setAuthOpen(false), []);
  useEffect(() => {
    const login = () => setAuthOpen(true);
    addEventListener('juantools-login', login);
    return () => removeEventListener('juantools-login', login);
  }, []);
  const name = typeof user?.user_metadata?.display_name === 'string' ? user.user_metadata.display_name : '';
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    // Kapag bukas ang Customize, ito muna ang hahawak ng Escape.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.getElementById('customize-panel')) close(); };
    addEventListener('keydown', onKey);
    addEventListener('hashchange', close);
    return () => { removeEventListener('keydown', onKey); removeEventListener('hashchange', close); };
  }, [open]);

  return (
    <>
      <button type="button" className="icon-btn menu-btn" aria-label="Open menu" aria-expanded={open} aria-controls="app-menu" onClick={() => setOpen(true)}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" /></svg></button>
      {/* Laging naka-mount para ma-apply ng Customize ang kulay pagbukas ng app. */}
      {createPortal(
        <div id="app-menu" className="drawer" hidden={!open} role="dialog" aria-modal="true" aria-label="Menu" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <section>
            <div className="drawer-head">
              <h2>Menu</h2>
              <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setOpen(false)}>✕</button>
            </div>
            <div className="menu-profile">
              <Mascot size={56} />
              {user
                ? <p><b>{name || 'Signed in'}</b><span>{user.email}</span></p>
                : <p><b>Guest</b><span>Sign in to use your account.</span></p>}
            </div>
            {!user && <button type="button" className="menu-login" onClick={() => { setOpen(false); setAuthOpen(true); }}>Log in / Create account</button>}
            <h3>Settings</h3>
            <div className="menu-group">
              <Customize signedIn={!!user} />
              <button type="button" aria-pressed={dark} onClick={onDark}>{dark ? 'Light mode' : 'Dark mode'}</button>
            </div>
            <button type="button" onClick={() => { setOpen(false); setReport(true); }}>Report or suggest</button>
            <h3>Info</h3>
            <div className="menu-group">
              <details>
                <summary>Privacy</summary>
                <p>Your study data is saved on this device and browser. If you sign in, your email, name and study data are also saved on our server, and logging out removes them from this device. When you make AI quizzes or math problems, text from your file is sent to an AI server. If you turn on reminders, our server keeps your browser’s push address and the reminder times. Deadline names stay on this device.</p>
              </details>
              <details>
                <summary>About</summary>
                <p>JuanTools is a study toolkit for Filipino students.</p>
              </details>
            </div>
            {user && <button type="button" onClick={() => { setOpen(false); dispatchEvent(new Event('juantools-streak')); }}>Study streak</button>}
            {user && <button type="button" className="menu-logout" onClick={async () => setFailed(!(await logout()))}>Log out</button>}
            {failed && <p role="status">Could not back up and log out. Check your internet and try again.</p>}
          </section>
        </div>, document.body
      )}
      {report && <ReportPage signedIn={!!user} onClose={() => setReport(false)} onLogin={() => setAuthOpen(true)} />}
      {authOpen && <Auth onClose={closeAuth} onDone={u => { setUser(u); closeAuth(); }} />}
    </>
  );
}
