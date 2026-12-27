import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Customize from './Customize';
import Auth, { useUser } from './Auth';

type Props = { dark: boolean; onDark: () => void };

/** Iisang menu para sa settings, privacy at info. */
export default function AppMenu({ dark, onDark }: Props) {
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const { user, setUser, logout } = useUser();
  const [failed, setFailed] = useState(false);
  const closeAuth = useCallback(() => setAuthOpen(false), []);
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
      <button type="button" className="icon-btn menu-btn" aria-label="Open menu" aria-expanded={open} aria-controls="app-menu" onClick={() => setOpen(true)}>☰</button>
      {/* Laging naka-mount para ma-apply ng Customize ang kulay pagbukas ng app. */}
      {createPortal(
        <div id="app-menu" className="drawer" hidden={!open} role="dialog" aria-modal="true" aria-label="Menu" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <section>
            <div className="drawer-head">
              <h2>Menu</h2>
              <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setOpen(false)}>✕</button>
            </div>
            {user
              ? <p className="drawer-user"><b>{name || 'Naka-log in'}</b><br />{user.email}</p>
              : <button type="button" onClick={() => { setOpen(false); setAuthOpen(true); }}>Log in / Create account</button>}
            <Customize />
            <button type="button" aria-pressed={dark} onClick={onDark}>{dark ? 'Light mode' : 'Dark mode'}</button>
            <details>
              <summary>Privacy</summary>
              <p>Sa device at browser na ito naka-save ang study data mo. Kapag gumawa ka ng account, naka-save sa server ang email at pangalan mo. Kapag gumawa ka ng quiz o math problems gamit ang AI, ipinapadala sa AI server ang text mula sa file mo.</p>
            </details>
            <details>
              <summary>About</summary>
              <p>JuanTools: toolkit para sa mga estudyanteng Pilipino.</p>
            </details>
            {user && <button type="button" onClick={async () => setFailed(!(await logout()))}>Log out</button>}
            {failed && <p role="status">Hindi nakapag-log out. Subukan ulit.</p>}
          </section>
        </div>, document.body
      )}
      {authOpen && <Auth onClose={closeAuth} onDone={u => { setUser(u); closeAuth(); }} />}
    </>
  );
}
