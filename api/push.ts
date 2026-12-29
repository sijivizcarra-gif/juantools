// Web Push reminders. The server keeps only each device's push address and the due times: no deadline names.
declare const process: { env: Record<string, string | undefined> };

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** Only real browser push services, so this function cannot be used to call other sites. */
export function pushHost(endpoint: unknown): string | null {
  if (typeof endpoint !== 'string' || endpoint.length > 600) return null;
  try {
    const u = new URL(endpoint);
    const ok = u.protocol === 'https:' && !u.port && /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(u.hostname);
    return ok ? u.origin : null;
  } catch { return null; }
}

/** Signed VAPID token (ES256) that tells the push service who is sending. */
export async function vapidToken(origin: string, publicKey: string, privateKey: string, subject: string, now = Date.now()) {
  const point = unb64(publicKey);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: privateKey, x: b64(point.slice(1, 33)), y: b64(point.slice(33, 65)) }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = (v: object) => b64(new TextEncoder().encode(JSON.stringify(v)));
  const body = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: origin, exp: Math.floor(now / 1000) + 3600, sub: subject })}`;
  return `${body}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body)))}`;
}

function config() {
  const e = process.env;
  const url = e.SUPABASE_URL?.trim().replace(/\/+$/, ''), service = e.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const publicKey = e.VAPID_PUBLIC_KEY?.trim(), privateKey = e.VAPID_PRIVATE_KEY?.trim(), secret = e.PUSH_CRON_SECRET?.trim();
  return url && service && publicKey && privateKey && secret ? { url, service, publicKey, privateKey, secret, subject: e.VAPID_SUBJECT?.trim() || 'https://juantools.vercel.app' } : null;
}
type Config = NonNullable<ReturnType<typeof config>>;

async function db(c: Config, method: string, query: string, body?: unknown, prefer?: string) {
  const res = await fetch(`${c.url}/rest/v1/push_reminders${query}`, {
    method,
    headers: { apikey: c.service, authorization: `Bearer ${c.service}`, 'content-type': 'application/json', ...(prefer ? { prefer } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw new Error(`database ${res.status}`);
  return res;
}

/** Hanggang 30 pag-save kada oras bawat IP. Kapag sira ang limiter, tuloy pa rin ang reminders. */
async function allowed(c: Config, request: Request): Promise<boolean> {
  try {
    const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    const key = 'push:' + b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)));
    const res = await fetch(`${c.url}/rest/v1/rpc/auth_throttle`, {
      method: 'POST', headers: { apikey: c.service, authorization: `Bearer ${c.service}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_key: key, p_max: 30, p_seconds: 3600 }),
    });
    return !res.ok || await res.json() !== false;
  } catch { return true; }
}

/** Sends every reminder that is due. Rows are deleted as they are taken, so none is sent twice. */
async function sendDue(c: Config) {
  const res = await db(c, 'DELETE', `?due_at=lte.${encodeURIComponent(new Date().toISOString())}`, undefined, 'return=representation');
  const rows = await res.json() as { endpoint: string; due_at: string }[];
  // Anything more than 30 minutes late is dropped rather than shown as news.
  const endpoints = [...new Set(rows.filter(r => Date.now() - Date.parse(r.due_at) < 30 * 60_000).map(r => r.endpoint))];
  let sent = 0;
  // Pumalya ang pagpapadala: ibalik ang row para subukan sa susunod na minuto (hanggang 30 minuto).
  const retryLater = async (endpoint: string) => {
    const again = rows.filter(r => r.endpoint === endpoint && Date.now() - Date.parse(r.due_at) < 30 * 60_000);
    if (again.length) await db(c, 'POST', '', again.map(r => ({ endpoint, due_at: r.due_at })), 'resolution=ignore-duplicates');
  };
  await Promise.all(endpoints.map(async endpoint => {
    const origin = pushHost(endpoint);
    if (!origin) return;
    try {
      const token = await vapidToken(origin, c.publicKey, c.privateKey, c.subject);
      // No message body: the phone looks up the deadline name in its own storage.
      const push = await fetch(endpoint, { method: 'POST', headers: { authorization: `vapid t=${token}, k=${c.publicKey}`, ttl: '1800', urgency: 'high' } });
      if (push.status === 404 || push.status === 410) await db(c, 'DELETE', `?endpoint=eq.${encodeURIComponent(endpoint)}`);
      else if (push.ok) sent++;
      else await retryLater(endpoint);
    } catch { await retryLater(endpoint).catch(() => {}); }
  }));
  return sent;
}

export async function GET(): Promise<Response> {
  const c = config();
  return c ? reply(200, { key: c.publicKey }) : reply(503, { error: 'Push is not set up.' });
}

export async function POST(request: Request): Promise<Response> {
  const c = config();
  if (!c) return reply(503, { error: 'Push is not set up.' });
  try {
    // The scheduler in the database calls this every minute with the secret.
    if (request.headers.get('x-cron-secret') !== null) {
      return request.headers.get('x-cron-secret') === c.secret ? reply(200, { sent: await sendDue(c) }) : reply(401, { error: 'Not allowed.' });
    }
    const origin = request.headers.get('origin');
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) return reply(403, { error: 'Request origin is not allowed.' });
    const text = await request.text();
    if (text.length > 8192) return reply(413, { error: 'Too large.' });
    const body = JSON.parse(text) as { endpoint?: unknown; times?: unknown };
    if (!pushHost(body.endpoint) || !Array.isArray(body.times)) return reply(400, { error: 'Invalid request.' });
    const now = Date.now();
    const times = [...new Set(body.times.filter((t): t is number => Number.isFinite(t) && t > now && t < now + 366 * 86_400_000))].slice(0, 100);
    // Hindi hinaharang ang pag-unsubscribe (walang times).
    if (times.length && !(await allowed(c, request))) return reply(429, { error: 'Too many requests. Try again later.' });
    // Replace everything saved for this device.
    await db(c, 'DELETE', `?endpoint=eq.${encodeURIComponent(body.endpoint as string)}`);
    if (times.length) await db(c, 'POST', '', times.map(t => ({ endpoint: body.endpoint, due_at: new Date(t).toISOString() })), 'resolution=ignore-duplicates');
    return reply(200, { saved: times.length });
  } catch (e) {
    console.error("push:", String(e));
    return reply(502, { error: 'Reminder service is unavailable.' });
  }
}
