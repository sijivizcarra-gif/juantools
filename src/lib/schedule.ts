export type Class = { id: string; subject: string; day: number; start: string; end: string; room: string };
export type Exam = { id: string; subject: string; type: string; date: string; time: string; room: string; notes: string };

export const load = <T>(key: string): T[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const clock = (t: string) => { const [h = 0, m = 0] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const at = (d: Date, t: string) => { const [h = 0, m = 0] = t.split(':').map(Number), x = new Date(d); x.setHours(h, m, 0, 0); return x; };
export const examAt = (e: Exam) => at(new Date(e.date + 'T00:00'), e.time);
export const until = (ms: number) => {
  const m = Math.max(0, Math.ceil(ms / 60000));
  return m >= 1440 ? `${Math.floor(m / 1440)}d ${Math.floor(m / 60) % 24}h` : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
};
export function nextClass(list: Class[], now = new Date()) {
  return list.map(c => {
    const d = new Date(now);
    d.setDate(d.getDate() + ((c.day - d.getDay() + 7) % 7));
    if (at(d, c.end) <= now) d.setDate(d.getDate() + 7);
    return { ...c, when: at(d, c.start) };
  }).sort((a, b) => +a.when - +b.when)[0];
}
export const overlap = (list: Class[], c: Class) => list.find(x => x.id !== c.id && x.day === c.day && c.start < x.end && x.start < c.end);
