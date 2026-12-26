// Progress ng user: isang row lang, naka-gzip + base64. Walang files.
import { getAccessToken, withAuth } from './_lib/auth.js';
import { json } from './_lib/security.js';
import { supabaseAuth } from './_lib/supabase.js';

const MAX = 100_000; // characters pagkatapos i-compress

const handler = withAuth(['GET', 'PUT'], async (request) => {
  const accessToken = getAccessToken(request);
  if (!accessToken) return json(401, { error: 'You are not signed in.' }); // i-refresh, tapos ulitin

  if (request.method === 'GET') {
    const rows = await supabaseAuth<{ data: string; version: number }[]>('/rest/v1/user_data?select=data,version', { accessToken });
    return json(200, rows[0] ?? { data: null, version: 0 });
  }

  const raw = await request.text();
  if (raw.length > MAX + 200) return json(413, { error: 'Your saved data is too large.' });
  let body: { data?: unknown; version?: unknown } | null = null;
  try { body = JSON.parse(raw); } catch { /* sira ang JSON */ }
  const data = body?.data, version = body?.version;
  if (typeof data !== 'string' || data.length > MAX || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
    || !Number.isInteger(version) || (version as number) < 0) return json(400, { error: 'Invalid data.' });

  const saved = await supabaseAuth<number>('/rest/v1/rpc/save_data', {
    method: 'POST', accessToken, body: { p_data: data, p_version: version },
  });
  // Mas bago ang nasa server (galing ibang device): kunin muna (GET), pagsamahin, ulitin.
  return saved < 0 ? json(409, { error: 'Newer data exists.' }) : json(200, { version: saved });
});

export default { fetch: handler };
