// Backup ng lahat ng data sa account. Ang phone pa rin ang pangunahing storage.
import { useEffect } from 'react';
import { GONE, decide, merge, snap, type Snap } from './syncRule';

const META = 'juantools-sync';
// Para sa phone lang ang mga ito, hindi sa account.
const DEVICE = [META, 'juantools-widget-ready', 'juantools-widget-asked', 'juantools-perms', 'juantools-install-seen', 'juantools-deadline-sent', 'juantools-deadline-notified-day', 'juantools-math-doomed', 'juantools-push', 'juantools-install', 'juantools-widget-choose', 'juantools-goto'];
const CONTENT = /^(ls:(juantools-(deadlines|tasks|goals|journal|decks|cal-notes|formulas|grades|baon|streak|wear|buddy|subjects|lesson-folders|classes|exams|class-days))$|note:|doc:)/;
const DBS = { note: ['juantools-math', 'notes'], asset: ['juantools-math', 'assets'], doc: ['juantools-docs', 'docs'] } as const;
type Kind = keyof typeof DBS;
type Meta = { owner: string; base: Record<string, string>; items?: Record<string, Snap> };
let stopped = false, queue: Promise<unknown> = Promise.resolve();

const mine = (k: string) => (k.startsWith('juantools') || k.startsWith('docunest')) && !DEVICE.includes(k);
const readMeta = (owner: string): Meta => {
  try { const m = JSON.parse(localStorage.getItem(META) ?? 'null') as Meta | null; if (m) return m; } catch { /* sira */ }
  return { owner, base: {} };
};

/** Errors are thrown: a failed read must never look like deleted data. */
async function db<T>(kind: Kind, mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const [name, store] = DBS[kind];
  const conn = await new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => {
      if (name === 'juantools-docs') r.result.createObjectStore('docs', { keyPath: 'hash' });
      else { r.result.createObjectStore('notes', { keyPath: 'id' }); r.result.createObjectStore('assets'); }
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  try {
    return await new Promise<T>((ok, no) => {
      const tx = conn.transaction(store, mode), r = act(tx.objectStore(store));
      tx.oncomplete = () => ok(r.result);
      tx.onabort = tx.onerror = () => no(tx.error);
    });
  } finally { conn.close(); }
}

const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), n => n.toString(16).padStart(2, '0')).join('');

/** key -> [hash, paano kunin ang laman] */
async function scan() {
  const out = new Map<string, [string, () => Promise<string>]>();
  const add = async (key: string, value: string) => out.set(key, [await sha(value), async () => value]);
  for (const k of Object.keys(localStorage).filter(mine)) await add('ls:' + k, localStorage.getItem(k)!);
  for (const kind of ['note', 'doc'] as const) {
    for (const row of await db<any[]>(kind, 'readonly', s => s.getAll())) await add(`${kind}:${row.id ?? row.hash}`, JSON.stringify(row));
  }
  // Ang mga litrato (asset:) ay sa phone lang; hindi ina-upload.
  return out;
}

async function api(query = '', init?: RequestInit): Promise<any> {
  const go = () => fetch('/api/sync' + query, init);
  let res = await go();
  if (res.status === 401 && (await fetch('/api/auth/refresh', { method: 'POST' })).ok) res = await go();
  if (!res.ok) throw new Error('Sync failed: ' + res.status);
  return res.json();
}

async function write(key: string, data?: string) {
  const at = key.indexOf(':'), kind = key.slice(0, at), id = key.slice(at + 1);
  if (kind === 'ls') { if (data === undefined) localStorage.removeItem(id); else localStorage.setItem(id, data); return; }
  const k = kind as Kind;
  if (data === undefined) await db(k, 'readwrite', s => s.delete(id));
  else if (k === 'asset') {
    const comma = data.indexOf(','), type = data.slice(5, data.indexOf(';'));
    const blob = new Blob([Uint8Array.from(atob(data.slice(comma + 1)), c => c.charCodeAt(0))], { type });
    await db(k, 'readwrite', s => s.put(blob, id));
  }
  else await db(k, 'readwrite', s => s.put(JSON.parse(data)));
}

/** pull=false: upload lang, para hindi mag-reload habang may ginagawa. */
async function run(owner: string, pull: boolean) {
  const saved = localStorage.getItem(META), meta = readMeta(owner);
  // Data ng ibang account na naiwan (hal. nag-expire ang login): huwag ihalo at huwag burahin.
  if (meta.owner !== owner) return leave(`This phone still has data from ${meta.owner}. Log in to that account and log out first.`);
  const cloud = new Map<string, string>();
  for (let offset = 0; ; offset += 500) {
    const { items } = await api(`?offset=${offset}`);
    for (const x of items) if (!x.key.startsWith('asset:')) cloud.set(x.key, x.hash);
    if (items.length < 500) break;
  }
  const local = await scan();
  // Unang login na may gamit na ang phone at ang account: magtanong muna.
  if (!saved && cloud.size && [...local.keys()].some(k => CONTENT.test(k) && !(k.startsWith('ls:') && ['{}', '[]'].includes(localStorage.getItem(k.slice(3)) ?? '')))
    && !confirm('This account already has saved data. Combine it with the data on this phone? Where both differ, the account wins. Cancel logs you out and keeps this phone as it is.')) return leave();
  let changed = false, waiting = false;
  const skipped: string[] = [];
  try {
    for (const key of new Set([...local.keys(), ...cloud.keys(), ...Object.keys(meta.base).filter(k => !k.startsWith('asset:'))])) {
      if (stopped) break;
      const mineHash = local.get(key)?.[0], theirs = cloud.get(key);
      const what = decide(mineHash, theirs, meta.base[key]);
      const q = '?key=' + encodeURIComponent(key);
      let now = mineHash;
      const send = async (hash: string, data: string, prev: string | null = theirs ?? null) => {
        const body = JSON.stringify({ prev, key, hash, data });
        // Limit ng server: 3M characters at mga 4 MB na request.
        if (data.length > 3_000_000 || new TextEncoder().encode(body).length > 4_000_000) return false;
        // Puno na ang storage o tinanggihan: laktawan ang item na ito, ituloy ang iba.
        try { await api('', { method: 'PUT', headers: { 'content-type': 'application/json' }, body }); }
        catch (e) { console.warn(e); return false; }
        return true;
      };
      if (what === 'push') {
        if (mineHash === undefined) { if (!(await send(GONE, ''))) continue; now = GONE; }
        else if (!(await send(mineHash, await local.get(key)![1]()))) { skipped.push(key.replace(/^\w+:(juantools-)?/, '')); continue; }
      } else if (what === 'pull' || what === 'merge') {
        if (!pull) { waiting = true; continue; }
        if (theirs === GONE) await write(key, undefined);
        else {
          let data: string = (await api(q)).data;
          if (what === 'merge' && key.startsWith('ls:')) data = merge(await local.get(key)![1](), data, meta.items?.[key]);
          if (what === 'merge' && key.startsWith('note:')) {   // parehong na-edit ang note: itabi ang kopya ng phone
            const note = JSON.parse(await local.get(key)![1]());
            const id = `${note.id}-copy-${Date.now()}`, label = note.title !== undefined ? 'title' : 'name';
            await write(`note:${id}`, JSON.stringify({ ...note, id, [label]: `${note[label] ?? 'Note'} (phone copy)` }));
          }
          await write(key, data);
          if (what === 'merge' && (await sha(data)) !== theirs) { now = await sha(data); if (!(await send(now, data))) now = theirs; /* subukan ulit sa susunod */ }
          else now = theirs;
        }
        if (theirs === GONE) now = GONE;
        changed = true;
      }
      if (now === undefined) delete meta.base[key]; else meta.base[key] = now;
      if (key.startsWith('ls:')) {   // tandaan ang mga item na ngayon ay tugma na
        const value = localStorage.getItem(key.slice(3)), s = value === null || now !== await sha(value) ? undefined : snap(value);
        meta.items ??= {};
        if (s) meta.items[key] = s; else if (now === GONE || now === undefined) delete meta.items[key];
      }
    }
  } finally { if (!stopped) localStorage.setItem(META, JSON.stringify(meta)); }
  return { changed, skipped, waiting };
}

async function leave(why?: string) {
  stopped = true;
  if (why) alert(why);
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
  location.reload();
  return { changed: false, skipped: [] as string[], waiting: false };
}

/** Hindi na dapat dumating sa phone na ito ang reminders ng account na nag-logout. */
async function dropPush() {
  try {
    const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();
    if (sub) {
      await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, times: [] }) }).catch(() => {});
      await sub.unsubscribe();
    }
    await caches.delete('juantools-push');
  } catch { /* walang push */ }
}

const sync = (owner: string, pull: boolean) => {
  const next = queue.then(() => run(owner, pull));
  queue = next.catch(() => {});
  return next;
};

async function clear() {
  for (const k of Object.keys(localStorage)) if (mine(k) || k === META) localStorage.removeItem(k);
  for (const kind of ['note', 'doc'] as const) await db(kind, 'readwrite', s => s.clear());
}

export async function beforeLogout(owner: string): Promise<boolean> {
  try {
    const { skipped } = await sync(owner, false);
    return !stopped && (!skipped.length || confirm(`Too large to back up, and will be deleted from this phone: ${skipped.join(', ')}. Log out anyway?`));
  } catch { return false; }
}

/** Balik sa umpisa ang app pagkatapos mag-logout. */
export async function wipeAndRestart() {
  stopped = true;
  await queue;
  await dropPush();
  try { await clear(); } finally { location.replace('/'); }
}

export function useSync(owner?: string) {
  useEffect(() => {
    if (!owner) return;
    void navigator.storage?.persist?.().catch(() => false);
    const reload = (r: { changed: boolean }) => { if (r.changed && !stopped) location.reload(); };
    let asked = false;
    // first: pagbukas pa lang ng app, ligtas mag-reload. Pagkatapos noon, magtatanong muna.
    const go = (first: boolean, ask = false) => {
      if (stopped || !navigator.onLine) return;
      sync(owner, first).then(r => {
        if (first) return reload(r);
        if (!ask || !r.waiting || asked || stopped) return;
        asked = true;
        if (confirm('May bago galing sa ibang device. I-apply ngayon? Magre-reload ang app, kaya tapusin muna ang tina-type mo.')) return sync(owner, true).then(reload);
      }).catch(e => console.warn(e));
    };
    go(true);
    const timer = setInterval(() => go(false), 30_000);
    // Pagbalik sa app, kunin ang galing sa ibang device.
    const onShow = () => go(false, document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onShow);
    addEventListener('online', onShow);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onShow); removeEventListener('online', onShow); };
  }, [owner]);
}
