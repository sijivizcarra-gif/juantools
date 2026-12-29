/** local = nasa phone, cloud = nasa server, base = huling nagkatugma. Walang data na binubura dahil lang may kulang sa server: 'gone' (tombstone) lang ang patunay ng pagbura. */
export const GONE = 'gone';
export function decide(local?: string, cloud?: string, base?: string): 'same' | 'push' | 'pull' | 'merge' {
  if (local === cloud) return 'same';
  if (cloud === undefined) return local === undefined ? 'same' : 'push';
  if (local === undefined) return cloud === GONE ? 'same' : base === cloud ? 'push' : 'pull';
  if (base === local) return 'pull';
  if (base !== undefined) return 'push';
  return cloud === GONE ? 'push' : 'merge';
}

/** Pinagsasama ang dalawang JSON; sa parehong item, ang nasa account ang nananaig. */
export function merge(local: string, cloud: string): string {
  try {
    const a = JSON.parse(local), b = JSON.parse(cloud);
    const key = (x: any) => x?.id !== undefined ? String(x.id) : JSON.stringify(x);
    if (Array.isArray(a) && Array.isArray(b)) return JSON.stringify([...new Map([...a, ...b].map(x => [key(x), x])).values()]);
    if (a && b && typeof a === 'object' && typeof b === 'object') return JSON.stringify({ ...a, ...b });
  } catch { /* hindi JSON */ }
  return cloud;
}
