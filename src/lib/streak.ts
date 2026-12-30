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

/** 1 streak freeze kada 7 araw (max 2). Awtomatikong sumasalo sa naliban na araw. */
export function status(days: string[], now = Date.now()) {
  let n = 0, freezes = 0, last: number | undefined;
  const miss = (gap: number) => {
    if (gap <= 0) return;
    if (gap <= freezes) freezes -= gap; else n = freezes = 0;
  };
  for (const day of [...new Set(days)].sort()) {
    const at = Date.parse(day) / 86_400_000;
    if (last !== undefined) miss(at - last - 1);
    last = at;
    if (++n % 7 === 0) freezes = Math.min(2, freezes + 1);
  }
  if (last !== undefined) miss(Date.parse(today(now)) / 86_400_000 - last - 1); // buhay pa hanggang matapos ang araw
  return { n, freezes };
}
export const count = (days: string[], now = Date.now()) => status(days, now).n;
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
export const buddies = [
  { days: 0, id: 'carabao', label: 'Carabao' },
  { days: 100, id: 'tarsier', label: 'Tarsier' },
  { days: 200, id: 'eagle', label: 'Philippine eagle' },
] as const;
export type Buddy = (typeof buddies)[number]['id'];
const get = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const set = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* preference lang */ }
  dispatchEvent(new Event('juantools-wear'));
};
/** Outfit ng carabao. */
export const wearing = (): Wear => {
  const w = get('juantools-wear') as Wear | null;
  return w === 'glasses' || w === 'cap' || w === 'gold' ? w : 'none';
};
export const wear = (id: Wear) => set('juantools-wear', id);
/** Pet sa Home. Carabao ang default; binabasa rin ang lumang setting. */
export const buddy = (): Buddy => {
  const b = get('juantools-buddy') ?? get('juantools-wear');
  return b === 'tarsier' || b === 'eagle' ? b : 'carabao';
};
export const choose = (id: Buddy) => set('juantools-buddy', id);
