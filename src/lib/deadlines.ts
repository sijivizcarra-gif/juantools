export type Deadline = { id: number; name: string; date: string; time?: string };

const NOTIFY_KEY = 'juantools-deadline-notify';
const NOTIFIED_DAY_KEY = 'juantools-deadline-notified-day';

const pad2 = (n: number) => String(n).padStart(2, '0');

const localDayStamp = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const parseLocalDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const deadlineDaysLeft = (date: string) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseLocalDate(date).getTime() - today.getTime()) / 86_400_000);
};

/** The moment a deadline is due. Without a time it lasts until the end of its day. */
export const dueAt = (x: { date: string; time?: string }) => {
  const at = parseLocalDate(x.date);
  const [h, m] = (x.time || '23:59').split(':').map(Number);
  at.setHours(h, m, x.time ? 0 : 59, 0);
  return at.getTime();
};
export const minutesLeft = (x: { date: string; time?: string }, now = Date.now()) => Math.floor((dueAt(x) - now) / 60_000);
/** "2d 3h 15m left", or "1h 5m overdue". */
export function countdown(x: { date: string; time?: string }, now = Date.now()) {
  const left = minutesLeft(x, now), m = Math.abs(left < 0 ? Math.ceil((dueAt(x) - now) / 60_000) : left);
  const parts = [m >= 1440 ? `${Math.floor(m / 1440)}d` : '', m >= 60 ? `${Math.floor(m / 60) % 24}h` : '', `${m % 60}m`].filter(Boolean).join(' ');
  return `${parts} ${left < 0 ? 'overdue' : 'left'}`;
}
/** "Jan 3, 2:00 PM" */
export const dueLabel = (x: { date: string; time?: string }) => new Date(dueAt(x)).toLocaleString('en-PH', { month: 'short', day: 'numeric', ...(x.time ? { hour: 'numeric', minute: '2-digit' } : {}) });

/** Sa Android, bawal ang `new Notification`; kailangan dumaan sa service worker. */
async function show(title: string, body: string) {
  if (document.visibilityState === 'visible') return; // nasa app na ang user
  try {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/sw.js');
      await (await navigator.serviceWorker.ready).showNotification(title, { body, icon: '/icon-192.png', badge: '/badge-96.png' });
    } else new Notification(title, { body });
  } catch { /* hindi suportado sa browser na ito */ }
}

export const isNotifySupported = () => typeof window !== 'undefined' && 'Notification' in window;

export const getNotifyEnabled = () => {
  if (!isNotifySupported()) return false;
  try {
    return localStorage.getItem(NOTIFY_KEY) === '1' && Notification.permission === 'granted';
  } catch {
    return false;
  }
};

export const setNotifyEnabled = (enabled: boolean) => {
  try { localStorage.setItem(NOTIFY_KEY, enabled ? '1' : '0'); } catch { /* walang storage */ }
};

export async function requestNotifyPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotifySupported()) return 'unsupported';
  try {
    if (Notification.permission === 'granted') return 'granted';
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function notifyDueDeadlines(list: Deadline[], force = false): boolean {
  if (!isNotifySupported() || Notification.permission !== 'granted') return false;
  if (!force && !getNotifyEnabled()) return false;

  const todayKey = localDayStamp();
  if (!force) {
    try {
      if (localStorage.getItem(NOTIFIED_DAY_KEY) === todayKey) return false;
    } catch { /* ignore */ }
  }

  const urgent = list
    .map(item => ({ item, days: deadlineDaysLeft(item.date) }))
    .filter(x => x.days <= 2)
    .sort((a, b) => a.days - b.days);

  if (!urgent.length) {
    if (force) {
      void show('JuanTools reminders are on!', list.length
        ? 'No deadlines due within 2 days. We will remind you as they get closer.'
        : 'Add a deadline to receive reminders when it is coming up.');
      return true;
    }
    return false;
  }

  const top = urgent[0];
  const when = top.days < 0 ? 'overdue' : top.days === 0 ? 'due today' : top.days === 1 ? 'due tomorrow' : `due in ${top.days} days`;
  const extra = urgent.length > 1 ? ` (+${urgent.length - 1} more upcoming)` : '';
  void show(`JuanTools: ${top.item.name}`, `${top.item.name} is ${when}${top.item.time ? ` (${dueLabel(top.item)})` : ''}${extra}. Kaya mo 'yan!`);

  try { localStorage.setItem(NOTIFIED_DAY_KEY, todayKey); } catch { /* ignore */ }
  return true;
}

/** For deadlines with a time: one reminder a day before and one an hour before. Only works while the app is open. */
const SENT_KEY = 'juantools-deadline-sent';
function notifyTimed() {
  if (!getNotifyEnabled()) return;
  try {
    if (localStorage.getItem('juantools-push')) return; // the server sends these
    const list = JSON.parse(localStorage.getItem('juantools-deadlines') ?? '[]') as Deadline[];
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]') as string[];
    for (const x of list) {
      const left = x.time ? minutesLeft(x) : -1;
      if (left < 0 || left > 1440) continue;
      const key = `${x.id}|${x.date}|${x.time}|${left <= 60 ? 'hour' : 'day'}`;
      if (sent.includes(key)) continue;
      sent.push(key);
      void show(`JuanTools: ${x.name}`, `${countdown(x)}. Due ${dueLabel(x)}.`);
    }
    localStorage.setItem(SENT_KEY, JSON.stringify(sent.slice(-100)));
  } catch { /* walang storage */ }
}
if (typeof window !== 'undefined') setInterval(notifyTimed, 30_000);
