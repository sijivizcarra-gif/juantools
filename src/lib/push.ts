// Reminders that arrive even when the app is closed. Names stay on this device; the server only gets times.
import { dueAt, dueLabel, type Deadline } from './deadlines';
import { play, type Tone } from './timer';

const FLAG = 'juantools-push';
const CACHE = 'juantools-push';

/** When to ring for a deadline with a time: a day before, an hour before, and at the time itself. */
export function reminders(list: Deadline[], now = Date.now()) {
  // Araw-araw na aya, 7 PM sa oras ng phone, para sa susunod na 60 araw. Napapalitan tuwing bubuksan ang app.
  const daily = Array.from({ length: 61 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    return { at: d.setHours(19, 0, 0, 0), title: 'JuanTools', body: 'Want to study with me?' };
  });
  // Walang oras: isang paalala, 7 PM ng araw bago ang deadline.
  const dated = list.filter(x => !x.time).map(x => {
    const d = new Date(`${x.date}T19:00:00`);
    d.setDate(d.getDate() - 1);
    return { at: d.getTime(), title: `Due tomorrow: ${x.name}`, body: 'Start now while there is time.' };
  });
  const due = dated.concat(list.filter(x => x.time).flatMap(x => [[1440, 'Due in 1 day', 'Start now while there is time.'], [60, '1 hour left', 'Finish up and submit.'], [0, 'Due now', 'Time to hand it in.']].map(([before, when, tip]) => ({
    at: dueAt(x) - (before as number) * 60_000, title: `${when}: ${x.name}`, body: `${dueLabel(x)}. ${tip}`,
  }))));
  // Huwag isabay ang aya sa paalala ng deadline.
  const taken = new Set(due.map(r => r.at));
  return daily.filter(r => !taken.has(r.at)).concat(due).filter(r => r.at > now).sort((a, b) => a.at - b.at).slice(0, 100);
}
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** Matches the server with the deadlines on this device. Returns false when push is not available. */
export async function syncPush(list: Deadline[], enabled: boolean): Promise<boolean> {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      if (!enabled || Notification.permission !== 'granted') return false;
      const res = await fetch('/api/push');
      if (!res.ok) return false;
      const { key } = await res.json() as { key: string };
      subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    }
    const next = enabled ? reminders(list) : [];
    const cache = await caches.open(CACHE);
    // Recent entries stay so a push that is on its way can still find its name.
    const old = await cache.match('/push-data').then(r => r?.json()).catch(() => []) ?? [];
    const recent = enabled ? (old as typeof next).filter(r => r.at <= Date.now() && r.at > Date.now() - 30 * 60_000) : [];
    await cache.put('/push-data', new Response(JSON.stringify([...recent, ...next])));
    const res = await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: subscription.endpoint, times: next.map(r => r.at) }) });
    try { if (res.ok && enabled) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch { /* no storage */ }
    return res.ok;
  } catch {
    try { localStorage.removeItem(FLAG); } catch { /* no storage */ }
    return false;
  }
}

// While the app is open, a reminder also plays the chosen timer sound.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type !== 'juantools-reminder') return;
    let tone: Tone = 'bell';
    try { tone = JSON.parse(localStorage.getItem('juantools-sound') ?? '{}').tone ?? 'bell'; } catch { /* default */ }
    play(tone);
  });
}

// Pagbukas ng app, alisin ang mga notification para mawala ang bilang sa icon.
if (typeof document !== 'undefined') {
  const clear = () => {
    if (document.visibilityState !== 'visible') return;
    void (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.().catch(() => {});
    void navigator.serviceWorker?.ready.then(async r => (await r.getNotifications()).forEach(n => n.close())).catch(() => {});
  };
  document.addEventListener('visibilitychange', clear);
  clear();
}
