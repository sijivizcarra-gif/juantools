import { useEffect, useRef, useState } from 'react';
import { isNotifySupported, requestNotifyPermission, setNotifyEnabled } from '../lib/deadlines';

const SEEN = 'juantools-perms';
const state = () => (isNotifySupported() ? Notification.permission : 'unsupported');

/** Sariling paliwanag muna bago ang pop-up ng browser. Ang "Not now" ay hindi nagti-trigger ng browser prompt, kaya hindi nabo-block. */
export default function PermissionDialog({ ready }: { ready: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [perm, setPerm] = useState(state);
  const [want, setWant] = useState({ notify: true, storage: true });
  const [busy, setBusy] = useState(false);

  const open = () => { setPerm(state()); if (!ref.current?.open) ref.current?.showModal(); };
  useEffect(() => {
    // Sa browser, lumalabas lang ito kapag pinindot ang Reminders. Kusa lang sa naka-install na app.
    if (!ready || !matchMedia('(display-mode: standalone)').matches) return;
    try { if (!localStorage.getItem(SEEN)) open(); } catch { /* walang storage: huwag mangulit */ }
  }, [ready]);
  useEffect(() => {
    addEventListener('juantools-ask-perms', open);
    return () => removeEventListener('juantools-ask-perms', open);
  }, []);

  const done = () => {
    try { localStorage.setItem(SEEN, '1'); } catch { /* walang storage */ }
    ref.current?.close();
  };
  const allow = async () => {
    setBusy(true);
    let result = state();
    if (want.notify && result !== 'unsupported') {
      result = await requestNotifyPermission() as NotificationPermission;
      setNotifyEnabled(result === 'granted');
      dispatchEvent(new Event('juantools-perms'));
    }
    if (want.storage) await navigator.storage?.persist?.().catch(() => false);
    setBusy(false);
    setPerm(result);
    if (want.notify && result === 'denied') return; // ipakita kung paano i-on
    done();
  };

  const deny = () => {
    setNotifyEnabled(false);
    dispatchEvent(new Event('juantools-perms'));
    done();
  };

  const row = (key: keyof typeof want, title: string, text: string, disabled = false) => (
    <label className="perm-row">
      <span><b>{title}</b><small>{text}</small></span>
      <input type="checkbox" checked={!disabled && want[key]} disabled={disabled} onChange={e => setWant({ ...want, [key]: e.target.checked })} />
    </label>
  );

  return (
    <dialog ref={ref} className="perm" aria-labelledby="perm-title" onCancel={done}>
      <h2 id="perm-title">Notifications and storage</h2>
      <p>You can change these later.</p>
      {row('notify', 'Deadline reminders', perm === 'unsupported' ? 'Not supported in this browser.' : 'Get notified about deadlines when you open the app.', perm === 'unsupported' || perm === 'denied')}
      {row('storage', 'Keep data on this device', 'Helps stop the browser from clearing your lessons and notes.')}
      {perm === 'denied' && <p role="alert" className="perm-blocked">Notifications are blocked. To turn them on: tap the icon beside the web address, open <b>Permissions</b> or <b>Site settings</b>, set Notifications to <b>Allow</b>, then reload.</p>}
      <button type="button" className="main" disabled={busy} onClick={allow}>{busy ? 'Please wait…' : 'Continue'}</button>
      <button type="button" onClick={deny}>Not now</button>
    </dialog>
  );
}
