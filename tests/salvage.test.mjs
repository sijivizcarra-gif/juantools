import test from 'node:test';
import assert from 'node:assert/strict';
import { repairQuotes, itemObjects } from '../src/lib/pasted.ts';
import { parsePastedReply } from '../src/lib/manual.ts';

const good = (q, page = 1) => `{"q":"${q}?","a":"Stomata","wrong":["Roots","Stroma","Thylakoid"],"explanation":"Carbon dioxide enters through stomata.","statement":"CO2 enters through stomata.","falseStatement":"CO2 enters through roots.","page":${page}}`;
const bad = `{"q":"What does photosynthesis mean?","a":"Putting together with light","wrong":["Breaking down","Releasing energy","Absorbing food"],"explanation":"The word photosynthesis literally means "putting together with light."","statement":"x","falseStatement":"y","page":1}`;

test('an inner double quote is escaped and the object parses', () => {
  const fixed = repairQuotes(`{"items":[${bad}]}`);
  const obj = JSON.parse(fixed).items[0];
  assert.equal(obj.explanation, 'The word photosynthesis literally means "putting together with light."');
});

test('a valid reply stays the same after repair', () => {
  const text = `{"items":[${good('Where do plants make food')}]}`;
  assert.deepEqual(JSON.parse(repairQuotes(text)), JSON.parse(text));
});

test('one broken item does not drop the others', () => {
  const reply = `{"items":[${good('Which gas enters the leaf')}, ${bad}, ${good('Where is chlorophyll', 2)}]}`;
  assert.equal(itemObjects(repairQuotes(reply)).length, 3);
  const r = parsePastedReply(reply, 'choice', new Set([1, 2]), 3);
  assert.equal(r.items.length, 3);
  assert.equal(r.rawCount, 3);
  assert.equal(r.dropped, 0);
});

test('a reply cut in the middle keeps the complete items and counts the rest', () => {
  const reply = `{"items":[${good('Which gas enters the leaf')}, ${good('Where is chlorophyll', 2)}, {"q":"Cut`;
  const r = parsePastedReply(reply, 'choice', new Set([1, 2]), 3);
  assert.equal(r.items.length, 2);
});

test('the copy-paste prompt tells the AI to avoid inner double quotes and count items', async () => {
  const { buildManualPrompt } = await import('../src/lib/manual.ts');
  const p = buildManualPrompt({ slot: 'choice', count: 23, difficulty: 'Normal', chunk: { index: 0, total: 1, pages: [], pageFrom: 1, pageTo: 2, text: 'x', chars: 1 }, keyTerms: [], avoid: [] });
  assert.match(p, /never use the double-quote character/);
  assert.match(p, /exactly 23 objects/);
});
