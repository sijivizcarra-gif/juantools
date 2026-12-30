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
