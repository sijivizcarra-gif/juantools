export type Deadline = { id: number; name: string; date: string };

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

/** Sa Android, bawal ang `new Notification`; kailangan dumaan sa service worker. */
async function show(title: string, body: string) {
  try {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/sw.js');
      await (await navigator.serviceWorker.ready).showNotification(title, { body });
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
  void show(`JuanTools: ${top.item.name}`, `${top.item.name} is ${when}${extra}. Kaya mo 'yan!`);

  try { localStorage.setItem(NOTIFIED_DAY_KEY, todayKey); } catch { /* ignore */ }
  return true;
}
