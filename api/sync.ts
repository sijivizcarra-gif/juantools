// Data ng user, isang row kada item. GET = listahan o isang item, PUT = i-save, DELETE = burahin.
import { getAccessToken, withAuth } from './_lib/auth.js';
import { json } from './_lib/security.js';
import { supabaseAuth } from './_lib/supabase.js';

const MAX = 3_000_000;

const handler = withAuth(['GET', 'PUT', 'DELETE'], async (request) => {
  const accessToken = getAccessToken(request);
  if (!accessToken) return json(401, { error: 'You are not signed in.' });
  const query = new URL(request.url).searchParams, key = query.get('key');
  const where = `/rest/v1/user_items?key=eq.${encodeURIComponent(key ?? '')}`;

  if (request.method === 'GET') {
    if (key) {
      const rows = await supabaseAuth<{ data: string }[]>(`${where}&select=data`, { accessToken });
      return rows[0] ? json(200, rows[0]) : json(404, { error: 'Not found.' });
    }
    const offset = Math.max(0, Math.floor(Number(query.get('offset')) || 0));
    const items = await supabaseAuth<unknown[]>(`/rest/v1/user_items?select=key,hash&order=key&limit=500&offset=${offset}`, { accessToken });
    return json(200, { items });
  }
  if (request.method === 'DELETE') {
    if (!key) return json(400, { error: 'Missing key.' });
    await supabaseAuth(where, { method: 'DELETE', accessToken });
    return json(200, { ok: true });
  }
  let body: { key?: unknown; hash?: unknown; data?: unknown } | null = null;
  try { body = await request.json(); } catch { /* sira ang JSON */ }
  const { key: k, hash, data, prev } = (body ?? {}) as { key?: unknown; hash?: unknown; data?: unknown; prev?: unknown };
  if (typeof k !== 'string' || !k || k.length > 300 || typeof hash !== 'string' || hash.length > 64
    || k.startsWith('asset:') || typeof data !== 'string' || data.length > MAX) return json(400, { error: 'Invalid data.' });
  // Lumang app (walang prev): gaya ng dati. Bago: isinusulat lang kapag walang ibang nagbago sa cloud.
  if (prev === undefined) {
    await supabaseAuth('/rest/v1/user_items?on_conflict=user_id,key', {
      method: 'POST', accessToken, prefer: 'resolution=merge-duplicates', body: { key: k, hash, data },
    });
    return json(200, { ok: true });
  }
  const rows = typeof prev === 'string'
    ? await supabaseAuth<unknown[]>(`/rest/v1/user_items?key=eq.${encodeURIComponent(k)}&hash=eq.${encodeURIComponent(prev)}`, { method: 'PATCH', accessToken, prefer: 'return=representation', body: { hash, data } })
    : await supabaseAuth<unknown[]>('/rest/v1/user_items?on_conflict=user_id,key', { method: 'POST', accessToken, prefer: 'resolution=ignore-duplicates,return=representation', body: { key: k, hash, data } });
  return rows?.length ? json(200, { ok: true }) : json(409, { error: 'Changed on another device.' });
});

export default { fetch: handler };
