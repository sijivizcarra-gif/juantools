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
    allowed = false;
    assert.equal((await call({}, { 'x-real-ip': '1.2.3.4' })).status, 429);
    assert.equal(used.length, 0);
  } finally { globalThis.fetch = real; }
});
