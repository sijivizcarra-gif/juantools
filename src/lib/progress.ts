export type Score = { at: number; score: number; total: number; name: string };
export const percent = (a: { score: number; total: number }) => (a.total ? Math.round((a.score / a.total) * 100) : 0);
const mean = (list: Score[]) => Math.round(list.reduce((n, a) => n + percent(a), 0) / list.length);

/** Average ng huling 3 quiz laban sa 3 bago noon. Kapag kulang sa 6, wala munang paghahambing. */
export function trend(attempts: Score[]) {
  const sorted = [...attempts].sort((a, b) => b.at - a.at);
  if (sorted.length < 6) return { sorted, now: undefined, change: undefined };
  const now = mean(sorted.slice(0, 3));
  return { sorted, now, change: now - mean(sorted.slice(3, 6)) };
}
