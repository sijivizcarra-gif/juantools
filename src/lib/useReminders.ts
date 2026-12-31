// The one Reminders switch of the app, shared by Deadlines and Schedule.
import { useEffect, useState } from 'react';
import { getNotifyEnabled, isNotifySupported, notifyDueDeadlines, setNotifyEnabled, type Deadline } from './deadlines';

export function useReminders(list: Deadline[]) {
  const [on, setOn] = useState(getNotifyEnabled);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const sync = () => {
      setOn(getNotifyEnabled());
      if (getNotifyEnabled()) { setMessage('Reminders enabled!'); notifyDueDeadlines(list, true); }
    };
    addEventListener('juantools-perms', sync);
    return () => removeEventListener('juantools-perms', sync);
  }, [list]);

  const toggle = () => {
    setMessage('');
    if (on) { setNotifyEnabled(false); setOn(false); setMessage('Reminders paused.'); return; }
    if (!isNotifySupported()) { setMessage('Notifications are not supported here.'); return; }
    // Hindi pa pinapayagan: sariling pop-up muna bago ang tanong ng browser.
    if (Notification.permission !== 'granted') { dispatchEvent(new Event('juantools-ask-perms')); return; }
    setNotifyEnabled(true); setOn(true);
    notifyDueDeadlines(list, true);
    setMessage('Reminders enabled!');
  };
  return { on, message, toggle };
}
