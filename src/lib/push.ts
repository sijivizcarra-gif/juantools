// Reminders that arrive even when the app is closed. Names stay on this device; the server only gets times.
import { dueAt, dueLabel, type Deadline } from './deadlines';
import { play, type Tone } from './timer';
import { clock, examAt, load, type Class, type Exam } from './schedule';

const FLAG = 'juantools-push';
const CACHE = 'juantools-push';

/** When to ring for a deadline with a time: a day before, an hour before, and at the time itself. */
export function reminders(list: Deadline[], now = Date.now(), classes = load<Class>('juantools-classes'), exams = load<Exam>('juantools-exams')) {
  // Klase: 7 PM ng araw bago, sa susunod na 4 na linggo.
  const lessons = Array.from({ length: 29 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    const at = d.setHours(19, 0, 0, 0), day = (d.getDay() + 1) % 7;
    return classes.filter(c => c.day === day).map(c => ({ at, title: `Class tomorrow: ${c.subject}`, body: `${clock(c.start)}${c.room && `, ${c.room}`}` }));
  }).flat();
  // Exam: 1 linggo at 1 araw bago, 7 PM.
  const tests = exams.flatMap(e => [[7, 'Exam in 1 week'], [1, 'Exam tomorrow']].map(([before, when]) => {
    const d = examAt(e);
    d.setDate(d.getDate() - (before as number));
    return { at: d.setHours(19, 0, 0, 0), title: `${when}: ${e.subject}`, body: `${e.type}, ${clock(e.time)}${e.room && `, ${e.room}`}` };
  }));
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
  // Huwag isabay ang aya sa ibang paalala. Mauuna ang tunay na paalala sa limit na 100.
  const real = due.concat(lessons, tests).filter(r => r.at > now).sort((x, y) => x.at - y.at).slice(0, 100);
  const taken = new Set(real.map(r => r.at));
  const nudges = daily.filter(r => r.at > now && !taken.has(r.at)).slice(0, 100 - real.length);
  return real.concat(nudges).sort((a, b) => a.at - b.at);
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
