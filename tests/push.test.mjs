import test from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST, pushHost, vapidToken } from '../api/push.ts';

const b64 = b => Buffer.from(b).toString('base64url');
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicKey = b64(await crypto.subtle.exportKey('raw', pair.publicKey));
const privateKey = (await crypto.subtle.exportKey('jwk', pair.privateKey)).d;
const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';

test('only browser push services are accepted', () => {
  assert.ok(pushHost(endpoint));
  for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://127.0.0.1/', 5]) assert.equal(pushHost(bad), null);
});

test('the VAPID token verifies with the public key', async () => {
  const [h, p, s] = (await vapidToken('https://fcm.googleapis.com', publicKey, privateKey, 'mailto:a@b.co')).split('.');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, Buffer.from(s, 'base64url'), Buffer.from(`${h}.${p}`)));
});

test('save, send and refuse', async () => {
  assert.equal((await GET()).status, 503);
  Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 's', VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, PUSH_CRON_SECRET: 'secret' });
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push([init.method, String(url), init]);
    if (init.method === 'DELETE' && String(url).includes('due_at')) return Response.json([{ endpoint, due_at: new Date().toISOString() }]);
    return new Response('[]', { status: 201 });
  };
  const call = (headers, body) => POST(new Request('https://app.test/api/push', { method: 'POST', headers, body: JSON.stringify(body) }));
  try {
    assert.equal((await call({ origin: 'https://evil.com' }, { endpoint, times: [] })).status, 403);
    const saved = await (await call({ origin: 'https://app.test' }, { endpoint, times: [Date.now() + 60000, 5] })).json();
    assert.equal(saved.saved, 1);
    assert.equal((await call({ 'x-cron-secret': 'wrong' }, {})).status, 401);
    calls.length = 0;
    assert.equal((await (await call({ 'x-cron-secret': 'secret' }, {})).json()).sent, 1);
    const push = calls.find(c => c[1] === endpoint);
    assert.match(push[2].headers.authorization, /^vapid t=.+, k=/);
    assert.equal(push[2].body, undefined);
  } finally { globalThis.fetch = real; }
});
