import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../api/generate.ts';

const call = (body, headers = {}) => POST(new Request('https://juan.test/api/generate', { method: 'POST', headers, body: JSON.stringify({ count: 1, pages: [{ n: 1, text: 'x' }], ...body }) }));

test('key per feature, origin and limit', async () => {
  const real = fetch;
  let used = [], allowed = true;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('auth_throttle')) return Response.json(allowed);
    used.push(init.headers.authorization);
    return new Response('', { status: 429 });
  };
  Object.assign(process.env, { AI_URL: 'https://ai.test/v1', AI_MODEL: 'm', AI_KEY: 'main', AI_KEY_MATH: 'math', AI_KEY_CARDS: 'cards', SUPABASE_URL: 'https://db.test', SUPABASE_ANON_KEY: 'anon' });
  try {
    for (const [body, key] of [[{ kind: 'solve', style: 'mixed' }, 'math'], [{ kind: 'choice', feature: 'cards' }, 'cards'], [{ kind: 'choice', feature: 'quiz' }, 'main']]) {
      used = [];
      await call(body);
      assert.equal(used[0], `Bearer ${key}`);
    }
    used = [];
    assert.equal((await call({}, { origin: 'https://other.test' })).status, 403);
  } finally { globalThis.fetch = real; }
});

test('guest gets a signed pass and is blocked after the daily limit', async () => {
  const real = fetch;
  let starts = 0;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('auth_throttle')) return Response.json(JSON.parse(init.body).p_max === 3 ? ++starts <= 3 : true);
    if (String(url).includes('/auth/v1/user')) return Response.json({ id: 'u1' });
    return new Response('', { status: 500 });
  };
  Object.assign(process.env, { DEVICE_SECRET: 's'.repeat(40), SUPABASE_URL: 'https://db.test', SUPABASE_ANON_KEY: 'anon' });
  try {
    const first = await (await call({ start: true })).json();
    assert.ok(first.pass);
    assert.notEqual((await call({ pass: first.pass })).status, 429);
    assert.equal((await call({ pass: first.pass + 'x' })).status, 429);
    assert.equal((await call({})).status, 429);
    await call({ start: true }); await call({ start: true });
    const blocked = await call({ start: true });
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).needLogin, true);
    assert.equal((await call({ start: true }, { cookie: '__Host-jt_access=t' })).status, 200);
  } finally { globalThis.fetch = real; }
});
