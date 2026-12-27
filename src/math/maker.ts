// The AI request lives outside the page, so leaving the workspace never loses problems already received.
import { useSyncExternalStore } from 'react';
import type { Doc } from '../lib/documents';

export type Style = 'equations' | 'word' | 'mixed';
export type Made = { n: number; q: string; a: string; steps: string };
type Job = {
  noteId: string; style: Style; want: number; got: Made[]; placed: number; pages: string[]; slots: number;
  busy: string; error: string; file: File; doc?: Doc;
};
let job: Job | null = null, version = 0;
const subs = new Set<() => void>();
const tell = () => { version++; subs.forEach(f => f()); };
export const useMaker = () => { useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => version); return { job, version }; };

async function run(mine: Job) {
  const set = (part: Partial<Job>) => { Object.assign(mine, part); tell(); };
  const need = mine.want - mine.got.length;
  set({ busy: 'Reading the lesson', error: '' });
  try {
    mine.doc ??= await (await import('../lib/documents')).processDocument(mine.file, m => set({ busy: m }), false);
    const { generate } = await import('../lib/generate');
    await generate(mine.doc, need, 'English', m => set({ busy: m }), 'solve', {
      style: mine.style, avoid: mine.got.map(p => p.q),
      onItems: items => { for (const x of items) mine.got.push({ n: mine.got.length + 1, q: x.q, a: x.a, steps: x.explanation }); tell(); },
    });
    const left = mine.want - mine.got.length;
    set({ error: left > 0 ? `${mine.got.length} of ${mine.want} problems arrived. Retry to get the other ${left}.` : '' });
  } catch (e) {
    const why = e instanceof TypeError ? 'Could not reach the AI server. Check your connection.' : e instanceof Error && e.message ? e.message : 'The AI request failed.';
    set({ error: mine.got.length ? `${mine.got.length} of ${mine.want} problems arrived. ${why}` : why });
  }
  set({ busy: '' });
}
export function make(noteId: string, file: File, style: Style, want: number) {
  if (job?.busy) return;
  job = { noteId, file, style, want, got: [], placed: 0, pages: [], slots: 0, busy: '', error: '' };
  void run(job);
}
export const retry = () => { if (job && !job.busy) void run(job); };
export const dismiss = () => { if (job && !job.busy) { job = null; tell(); } };
