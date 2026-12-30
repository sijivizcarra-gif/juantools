import { useState } from 'react';
import { createPortal } from 'react-dom';
import ReportJuan from './ReportJuan';
import '../styles/report.css';

/** Report a problem o suggest an idea. Naka-log in lang ang makakapag-send. */
export default function ReportPage({ signedIn, onLogin, onClose }: { signedIn: boolean; onLogin: () => void; onClose: () => void }) {
  const [kind, setKind] = useState<'problem' | 'idea'>('problem');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const send = async (retried = false): Promise<void> => {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, message, page: location.hash, device: navigator.userAgent }) });
      if (res.status === 401 && !retried && (await fetch('/api/auth/refresh', { method: 'POST' })).ok) return send(true);
      if (res.ok) setSent(true);
      else setError((await res.json().catch(() => ({}))).error ?? 'Could not send. Try again.');
    } catch { setError('No internet connection. Try again.'); }
    setBusy(false);
  };

  return createPortal(
    <div className="rp" role="dialog" aria-modal="true" aria-label="Report or suggest">
      <header><button type="button" className="rp-back" aria-label="Back" onClick={onClose}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg></button><b>Report or suggest</b></header>
      {sent ? (
        <main>
          <ReportJuan kind="thanks" />
          <h1>Thank you!</h1><p>Your message was sent.</p>
          <button type="button" className="rp-go" onClick={onClose}>Back</button>
        </main>
      ) : (
        <main>
          <ReportJuan kind={kind} />
          <h1>{kind === 'problem' ? 'Something not working?' : 'Got an idea?'}</h1>
          <p>{kind === 'problem' ? 'Tell us what happened.' : 'Help us make JuanTools better.'}</p>
          <div className="rp-tabs">
            {(['problem', 'idea'] as const).map(k => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'problem' ? 'Problem' : 'Idea'}</button>)}
          </div>
          <textarea aria-label="Your message" maxLength={1000} value={message} onChange={e => setMessage(e.target.value)}
            placeholder={kind === 'problem' ? 'What went wrong?' : 'What should we add or improve?'} />
          <small>{message.length} / 1000 (at least 10)</small>
          {error && <p role="alert">{error}</p>}
          {signedIn
            ? <button type="button" className="rp-go" disabled={busy || message.trim().length < 10} onClick={() => send()}>{busy ? 'Sending...' : 'Send'}</button>
            : <button type="button" className="rp-go" onClick={onLogin}>Log in to send</button>}
          <small>Your account, the page and device type are included. Your notes and files are never sent.</small>
        </main>
      )}
    </div>, document.body);
}
