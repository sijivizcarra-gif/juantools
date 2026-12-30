export const rewards = [
  { days: 3, id: 'glasses', label: 'Glasses' },
  { days: 10, id: 'cap', label: 'Graduation cap' },
  { days: 30, id: 'gold', label: 'Golden salakot' },
  { days: 100, id: 'tarsier', label: 'Tarsier pet' },
  { days: 200, id: 'eagle', label: 'Philippine eagle pet' },
] as const;
export type Wear = 'none' | (typeof rewards)[number]['id'];
type Data = { days: string[]; best: number };

const KEY = 'juantools-streak';
/** Araw sa Pilipinas, YYYY-MM-DD. */
export const today = (now = Date.now()) => new Date(now + 8 * 3_600_000).toISOString().slice(0, 10);
const before = (day: string) => new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10);

export function count(days: string[], now = Date.now()) {
  const set = new Set(days);
  let day = today(now), n = 0;
  if (!set.has(day)) day = before(day); // buhay pa hanggang matapos ang araw
  while (set.has(day)) { n++; day = before(day); }
  return n;
}
export function load(): Data {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Data | null;
    return { days: Array.isArray(d?.days) ? d.days : [], best: Number(d?.best) || 0 };
  } catch { return { days: [], best: 0 }; }
}
/** Ibinabalik ang bagong bilang kung ngayon lang na-activate, kundi 0. */
export function mark(): number {
  const d = load(), day = today();
  if (d.days.includes(day)) return 0;
  const days = [...d.days, day].sort().slice(-400), n = count(days);
  try { localStorage.setItem(KEY, JSON.stringify({ days, best: Math.max(d.best, n) })); } catch { return 0; }
  return n;
}
export const activity = () => dispatchEvent(new Event('juantools-activity'));
export const wearing = (): Wear => { try { return (localStorage.getItem('juantools-wear') as Wear) || 'none'; } catch { return 'none'; } };
export function wear(id: Wear) {
  try { localStorage.setItem('juantools-wear', id); } catch { /* preference lang */ }
  dispatchEvent(new Event('juantools-wear'));
}
