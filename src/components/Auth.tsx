import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Mascot from './Mascot';

export type User = { email?: string; user_metadata?: Record<string, unknown> };
type Reply = { user?: User | null; needsCode?: 'signup' | 'device' | 'recovery'; error?: string };
type Mode = 'login' | 'signup' | 'forgot' | 'signup-code' | 'device-code' | 'recovery-code';

async function call(path: string, body?: object): Promise<Reply & { ok: boolean }> {
  try {
    const res = await fetch('/api/auth/' + path, body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      : { method: path === 'me' ? 'GET' : 'POST' });
    const data = (await res.json()) as Reply;
    return { ...data, ok: res.ok };
  } catch {
    return { ok: false, error: 'Hindi maabot ang server. Subukan ulit.' };
  }
}

/** Sino ang naka-log in. Kapag expired ang access cookie, nagre-refresh muna. */
export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    void (async () => {
      let r = await call('me');
      if (!r.ok) r = await call('refresh');
      if (r.ok && r.user) setUser(r.user);
    })();
  }, []);
  const logout = async () => {
    const r = await call('logout', {});
    if (r.ok) setUser(null);
    return r.ok;
  };
  return { user, setUser, logout };
}

const heads: Record<Mode, [string, string, string]> = {
  login: ['Welcome back!', 'Tara, aral na!', 'var(--block-mint)'],
  signup: ['Create account', 'Libre para sa mga estudyante.', 'var(--block-lilac)'],
  forgot: ['Forgot password?', 'Padadalhan ka namin ng code.', 'var(--block-pink)'],
  'signup-code': ['Check your email', 'Ilagay ang 6-digit code.', 'var(--block-lilac)'],
  'device-code': ['Bagong device', 'Ilagay ang code na nasa email mo.', 'var(--block-mint)'],
  'recovery-code': ['New password', 'Ilagay ang code at bagong password.', 'var(--block-pink)'],
};

export default function Auth({ onDone, onClose }: { onDone: (user: User) => void; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const go = (next: Mode) => { setMode(next); setNote(''); setCode(''); setPassword(''); };
  const type = mode.split('-')[0];
  const isCode = mode.endsWith('-code');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote('');
    const r = mode === 'login' ? await call('login', { email, password })
      : mode === 'signup' ? await call('signup', { email, password, displayName: name })
      : mode === 'forgot' ? await call('code', { action: 'forgot', email })
      : await call('code', { action: 'verify', type, email, code, password });
    setBusy(false);
    if (r.needsCode) go(`${r.needsCode}-code`);
    else if (r.ok && r.user) onDone(r.user);
    else setNote(r.error ?? 'May mali. Subukan ulit.');
  };
  const resend = async () => {
    setBusy(true);
    const r = await call('code', { action: 'resend', type, email });
    setBusy(false);
    setNote(r.ok ? 'Nagpadala ulit ng code.' : r.error ?? 'Hindi naipadala.');
  };

  const [title, sub, color] = heads[mode];
  return createPortal(
    <div className="auth" role="dialog" aria-modal="true" aria-label={title}>
      <div className="auth-box">
        <div className="auth-hero" style={{ background: color }}>
          <div><h1>{title}</h1><p>{sub}</p></div>
          <Mascot size={84} />
        </div>
        <form onSubmit={submit}>
          {mode === 'signup' && <label>Name<input value={name} maxLength={80} autoComplete="name" onChange={e => setName(e.target.value)} /></label>}
          {!isCode && <label>Email<input type="email" required value={email} autoComplete="email" onChange={e => setEmail(e.target.value)} /></label>}
          {isCode && <label>6-digit code<input required value={code} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} onChange={e => setCode(e.target.value)} /></label>}
          {(mode === 'login' || mode === 'signup' || mode === 'recovery-code') && (
            <label>{mode === 'recovery-code' ? 'New password' : 'Password'}<input type="password" required minLength={mode === 'login' ? undefined : 8} maxLength={72} value={password} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} onChange={e => setPassword(e.target.value)} /></label>
          )}
          {mode === 'login' && <button type="button" className="link end" onClick={() => go('forgot')}>Forgot password?</button>}
          {note && <p role="status">{note}</p>}
          <button type="submit" className="go" disabled={busy}>{busy ? 'Sandali…' : mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send code' : 'Confirm'}</button>
          {isCode && <button type="button" className="link" disabled={busy} onClick={resend}>Resend code</button>}
          {mode === 'login'
            ? <button type="button" className="link" onClick={() => go('signup')}>Wala pang account? Create account</button>
            : <button type="button" className="link" onClick={() => go('login')}>Back to log in</button>}
          <button type="button" className="link" onClick={onClose}>Continue as guest</button>
        </form>
      </div>
    </div>, document.body
  );
}
