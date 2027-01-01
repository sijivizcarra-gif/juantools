import { upgrade, type Note } from './model.ts';

async function run<T>(name: 'notes' | 'assets', mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open('juantools-math', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('notes', { keyPath: 'id' }); r.result.createObjectStore('assets'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction(name, mode), r = act(tx.objectStore(name));
      tx.oncomplete = () => ok(r.result);
      tx.onabort = tx.onerror = () => no(tx.error);
    });
  } finally { db.close(); }
}
// Errors are NOT swallowed: the page must warn the user when saving fails.
export const listNotes = async () => (await run<Note[]>('notes', 'readonly', s => s.getAll())).map(n => ({ ...n, pages: n.pages.map(upgrade) }));
export const saveNote = (n: Note) => run('notes', 'readwrite', s => s.put(n));
export const deleteNote = (id: string) => run('notes', 'readwrite', s => s.delete(id));
export const saveAsset = (id: string, data: Blob) => run('assets', 'readwrite', s => s.put(data, id));
export const loadAsset = (id: string) => run<Blob | undefined>('assets', 'readonly', s => s.get(id));
export const deleteAsset = (id: string) => run('assets', 'readwrite', s => s.delete(id));
