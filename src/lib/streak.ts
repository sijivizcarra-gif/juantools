export const rewards = [
  { days: 3, id: 'glasses', label: 'Glasses' },
  { days: 10, id: 'cap', label: 'Graduation cap' },
  { days: 30, id: 'gold', label: 'Golden salakot' },
  { days: 100, id: 'tarsier', label: 'Tarsier pet' },
  { days: 200, id: 'eagle', label: 'Philippine eagle pet' },
] as const;
export type Wear = (typeof rewards)[number]['id'];
type Data = { days: string[]; best: number };

const KEY = 'juantools-streak';
/** Araw sa Pilipinas, YYYY-MM-DD. */
export const today = (now = Date.now()) => new Date(now + 8 * 3_600_000).toISOString().slice(0, 10);

/** Libreng freeze kada buwan: 3, at 5 kapag 100 araw pataas ang streak. */
export const allowance = (streak: number) => (streak >= 100 ? 5 : 3);

/** Awtomatikong sinasalo ng freeze ang naliban na araw. Kapag ubos na ang freeze ng buwan, balik sa 0. */
export function status(days: string[], now = Date.now()) {
  const done = new Set(days), first = [...done].sort()[0], end = today(now);
  const used: Record<string, number> = {};
  let n = 0;
  for (let at = Date.parse(first ?? end); ; at += 86_400_000) {
    const day = new Date(at).toISOString().slice(0, 10);
    if (day > end) break;
    if (done.has(day)) n++;
    else if (day < end && n > 0) { // ang araw ngayon ay hindi pa naliban
      const month = day.slice(0, 7);
      if ((used[month] ?? 0) < allowance(n)) used[month] = (used[month] ?? 0) + 1;
      else n = 0;
    }
  }
  const limit = allowance(n);
  return { n, limit, freezes: Math.max(0, limit - (used[end.slice(0, 7)] ?? 0)) };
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
  const days = [...d.days, day].sort().slice(-800), n = count(days);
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
/** Outfit ng carabao: puwedeng salamin at isang sumbrero nang sabay. */
export const wearing = (): Wear[] => (get('juantools-wear') ?? '').split(',').filter((w): w is Wear => w === 'glasses' || w === 'cap' || w === 'gold');
export const toggle = (id: Wear) => {
  const now = wearing();
  const hats: Wear[] = ['cap', 'gold'];
  const next = now.includes(id) ? now.filter(w => w !== id) : [...now.filter(w => !(hats.includes(id) && hats.includes(w))), id];
  set('juantools-wear', next.join(',') || 'none');
};
/** Pet sa Home. Carabao ang default; binabasa rin ang lumang setting. */
export const buddy = (): Buddy => {
  const b = get('juantools-buddy') ?? get('juantools-wear');
  return b === 'tarsier' || b === 'eagle' ? b : 'carabao';
};
export const choose = (id: Buddy) => set('juantools-buddy', id);
