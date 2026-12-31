// Subject folders. Maliit na text lang, kaya kasama sa account sync.
export type Subject = { id: string; name: string; color: string };
export type Folders = Record<string, string>; // hash ng lesson → id ng subject

export const COLORS = ['#c9b6f5', '#d2e8d0', '#f8d9c4', '#f8c9da', '#fbeccb', '#c5defa'];
/** Id ng folder ng lesson; '' kapag "No folder" o nabura na ang folder. */
export const folderOf = (hash: string, folders: Folders, subjects: Subject[]) =>
  subjects.some(s => s.id === folders[hash]) ? folders[hash]! : '';
export const dueCards = <T extends { status: string; due: number }>(cards: T[] = [], now = Date.now()) =>
  cards.filter(c => c.status !== 'new' && c.due <= now);
export const newSubject = (name: string, color: string): Subject =>
  ({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, name: name.trim().slice(0, 40), color });

/** Puting letra sa madilim na folder, maitim sa maliwanag. */
export const textOn = (color: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  return 0.299 * r! + 0.587 * g! + 0.114 * b! < 140 ? '#ffffff' : '#1e1b2e';
};

/** Gumagawa ng folder para sa bagong subject mula sa schedule (walang doble kahit iba ang laki ng letra). */
export function ensureSubject(name: string) {
  const clean = name.trim().slice(0, 40);
  if (!clean) return;
  try {
    const list: Subject[] = JSON.parse(localStorage.getItem('juantools-subjects') ?? '[]');
    if (list.some(s => same(s.name, clean))) return;
    localStorage.setItem('juantools-subjects', JSON.stringify([...list, newSubject(clean, COLORS[list.length % COLORS.length]!)]));
  } catch { /* walang storage */ }
}
export const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
