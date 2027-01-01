import { assets, uid, type Note, type Page } from './model.ts';
import { loadAsset, saveAsset } from './store.ts';

/** A backup is one .juantools file: the note, its pictures, and a version check. */
export const BACKUP_FORMAT = 'juantools-note';
export const BACKUP_VERSION = 1;
/** Most characters one note can have in the cloud (see lib/sync.ts). */
export const SYNC_LIMIT = 3_000_000;
/** Warn at this share of the limit, so there is time to split the note. */
export const WARN_AT = 0.8;

export type Backup = { note: Note; pictures: Record<string, string> };
export type Size = { chars: number; ratio: number; warn: boolean; over: boolean };

/** How close a note is to the sync limit. Pictures are not synced, so they do not count. */
export function noteSize(note: Note): Size {
  const chars = JSON.stringify(note).length, ratio = chars / SYNC_LIMIT;
  return { chars, ratio, warn: ratio >= WARN_AT, over: chars > SYNC_LIMIT };
}

export const noteAssets = (note: Note): string[] => [...new Set(note.pages.flatMap(assets))];

const bad = (): never => { throw new Error('This file is not a valid JuanTools backup.'); };
const isPage = (p: unknown): p is Page => {
  const q = p as Page;
  return !!q && typeof q === 'object' && typeof q.id === 'string' && typeof q.w === 'number' && typeof q.h === 'number'
    && typeof q.paper === 'string' && Array.isArray(q.items) && q.items.every(i => i && typeof i === 'object' && typeof (i as { t?: unknown }).t === 'string');
};

/** The text of a backup file. Throws if a picture is not on this phone yet. */
export function backupText(note: Note, pictures: Record<string, string>): string {
  const missing = noteAssets(note).filter(id => !(id in pictures));
  if (missing.length) throw new Error('Some pictures are still loading. Wait a moment, then save again.');
  return JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, saved: new Date().toISOString(), note, pictures });
}

/** Checks a backup file before anything is written. Throws a message the person can read. */
export function readBackup(text: string): Backup {
  let data: Record<string, unknown>;
  try { data = JSON.parse(text); } catch { return bad(); }
  if (!data || typeof data !== 'object' || data.format !== BACKUP_FORMAT) return bad();
  if (typeof data.version !== 'number' || !Number.isInteger(data.version) || data.version < 1) return bad();
  if (data.version > BACKUP_VERSION) throw new Error('This backup is from a newer JuanTools. Update the app, then open it.');
  const note = data.note as Note | undefined;
  if (!note || typeof note !== 'object' || typeof note.name !== 'string' || typeof note.id !== 'string') return bad();
  if (!Array.isArray(note.pages) || !note.pages.length || !note.pages.every(isPage)) return bad();
  const pictures = data.pictures as Record<string, unknown> | undefined;
  if (!pictures || typeof pictures !== 'object' || Array.isArray(pictures)) return bad();
  for (const v of Object.values(pictures)) if (typeof v !== 'string' || !v.startsWith('data:image/')) throw new Error('A picture in the backup is damaged.');
  const missing = noteAssets(note).filter(id => !(id in pictures));
  if (missing.length) throw new Error(`${missing.length} picture(s) are missing from this backup.`);
  return { note, pictures: pictures as Record<string, string> };
}

/** A copy with new ids, so importing never overwrites the note it came from. */
export function copyNote({ note, pictures }: Backup): Backup {
  const ids = new Map(noteAssets(note).map(id => [id, uid()] as const));
  const copy: Note = {
    ...note, id: uid(), name: `${note.name} (copy)`, updated: Date.now(),
    pages: note.pages.map(p => ({ ...p, id: uid(), bg: p.bg ? ids.get(p.bg) ?? p.bg : p.bg, items: p.items.map(i => (i.t === 'photo' ? { ...i, id: ids.get(i.id) ?? i.id } : i)) })),
  };
  const fresh: Record<string, string> = {};
  for (const [old, now] of ids) fresh[now] = pictures[old]!;
  return { note: copy, pictures: fresh };
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
}

const dataUrlToBlob = (url: string) => fetch(url).then(r => r.blob());

/** Reads the note and its pictures from this phone and makes the backup text. */
export async function makeBackupFile(note: Note): Promise<string> {
  const pictures: Record<string, string> = {};
  for (const id of noteAssets(note)) {
    const blob = await loadAsset(id);
    if (blob) pictures[id] = await blobToDataUrl(blob);
  }
  return backupText(note, pictures);
}

/** Saves a checked backup as a new note with its own pictures. Returns the new note. */
export async function saveCopy(backup: Backup): Promise<Note> {
  const { note, pictures } = copyNote(backup);
  for (const [id, url] of Object.entries(pictures)) await saveAsset(id, await dataUrlToBlob(url));
  return note;
}
