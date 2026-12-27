import test from 'node:test';
import assert from 'node:assert/strict';
import { POST, splitReply, validateFormulas } from '../api/generate.ts';
import { merge } from '../src/lib/formulas.ts';
import { snapLine, photoBox } from '../src/math/model.ts';

const pages = [{ n: 1, text: 'Limits\nSine limit: lim x→0 sin x / x = 1\nArea of a circle: A = πr²' }];

test('only formulas found in the file are accepted', () => {
  const ok = validateFormulas('Limits ;; Sine ;; \\lim_{x\\to 0}\\frac{\\sin x}{x}=1 ;; lim x→0 sin x / x = 1\nGeometry ;; Circle ;; A=\\pi r^2 ;; A = πr²', pages);
  assert.equal(ok.length, 2);
  for (const bad of [
    'Physics ;; Force ;; F=ma ;; F = ma', // not in the file
    'Geometry ;; Sphere ;; V=\\frac{4}{3}\\pi r^3 ;; A = πr²', // real quote, different formula
    'Geometry ;; Broken ;; A=\\frac{r ;; A = πr²', // does not render
    'Geometry ;; Short ;; A=\\pi r^2', 'garbage', '',
  ]) assert.deepEqual(validateFormulas(bad, pages), [], bad);
});

test('the formula block never damages the questions', () => {
  const a = splitReply('{"items":[1]}\n<<<FORMULAS\nx ;; {bad} ;; }\nFORMULAS>>>');
  assert.deepEqual(JSON.parse(a.json), { items: [1] });
  assert.deepEqual(JSON.parse(splitReply('{"items":[1]}\n<<<FORMULAS\ncut off {').json), { items: [1] });
  assert.equal(splitReply('{"items":[]}').lines, '');
});

test('one AI call returns items and formulas; bad formulas are ignored', async () => {
  const real = globalThis.fetch;
  Object.assign(process.env, { AI_URL: 'https://ai.test/v1', AI_KEY: 'k', AI_MODEL: 'm', GROQ_KEY: '', OPENROUTER_KEY: '', SUPABASE_URL: '' });
  const json = '{"items":[{"term":"Limit","clues":["The value a function approaches."],"page":1}]}';
  let calls = 0;
  const run = async (block) => {
    globalThis.fetch = async () => { calls++; return Response.json({ choices: [{ message: { content: json + block } }] }); };
    const res = await POST(new Request('https://x.test', { method: 'POST', body: JSON.stringify({ pages, count: 1, kind: 'identification', formulas: true }) }));
    return res.json();
  };
  try {
    const good = await run('\n<<<FORMULAS\nGeometry ;; Circle ;; A=\\pi r^2 ;; A = πr²\nFORMULAS>>>');
    assert.equal(good.items.length, 1); assert.equal(good.formulas.length, 1); assert.equal(calls, 1);
    const bad = await run('\n<<<FORMULAS\n{{{ nonsense');
    assert.equal(bad.items.length, 1); assert.equal(bad.formulas, undefined);
  } finally { globalThis.fetch = real; }
});

test('merge groups by lesson and skips duplicates, even after an edit', () => {
  const one = merge([], [{ lesson: 'Limits', name: 'a', tex: 'x = 1' }]);
  const two = merge(one, [{ lesson: 'limits', name: 'b', tex: 'x=1' }, { lesson: 'LIMITS', name: 'c', tex: 'y=2' }]);
  assert.equal(two.length, 1); assert.equal(two[0].formulas.length, 2);
  two[0].formulas[0].tex = 'x=10';
  assert.equal(merge(two, [{ lesson: 'Other', name: '', tex: 'x=1' }]).length, 1);
});

test('line snapping and photo placement', () => {
  const box = [0, 0, 800, 1130];
  assert.ok(Math.abs(snapLine(100, 100, 300, 108, box)[1] - 100) < 1e-6);
  assert.deepEqual(snapLine(100, 100, 300, 130, box), [300, 130]); // 8.5 degrees: left alone
  const [x, y] = snapLine(700, 100, 800, 201, box);
  assert.ok(x <= 800 && Math.abs((x - 700) - (y - 100)) < 1e-6);
  for (const [w, h] of [[4000, 3000], [3000, 4000], [100, 4000]]) { const b = photoBox(w, h); assert.ok(b[0] >= 0 && b[2] <= 752 && b[1] + b[3] <= 584); }
});
