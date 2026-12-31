// Review ng nabasang schedule: alin ang may tanong at kung puwede nang i-save. Walang AI dito.
import { problems } from './schedLayout.ts';
import type { Found } from './schedParse.ts';

export type Row = Found & { id: string; keep: boolean };
export type Review = { problems: Record<string, string[]>; flagged: number; kept: number; canSave: boolean };

/** Ang flagged na item na pinili pa ring i-save ang nagba-block. Ang inalis (keep = false) ay hindi sine-save. */
export function review(rows: Row[]): Review {
  const probs: Record<string, string[]> = {};
  let flagged = 0, kept = 0;
  for (const r of rows) {
    const why = problems(r);
    if (why.length) probs[r.id] = why;
    if (r.keep) { kept++; if (why.length) flagged++; }
  }
  return { problems: probs, flagged, kept, canSave: kept > 0 && flagged === 0 };
}

export const LAYOUT_NAME = { dayRows: 'Day rows', dayColumns: 'Day columns', list: 'List' } as const;
