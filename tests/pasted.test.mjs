import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPasted } from '../src/lib/pasted.ts';

test('markdown escapes from a chat app are removed', () => {
  const reply = String.raw`Here you go: { "items": \[ { "q": "Two\_words?", "wrong": \[ "a", "b" \], } \] }`;
  assert.deepEqual(JSON.parse(cleanPasted(reply)), { items: [{ q: 'Two_words?', wrong: ['a', 'b'] }] });
});
test('curly quotes work, and math inside strings stays', () => {
  assert.equal(JSON.parse(cleanPasted('{“q”: “Hi”}')).q, 'Hi');
  assert.equal(JSON.parse(cleanPasted(String.raw`{"q":"$\\frac{1}{2}$"}`)).q, String.raw`$\frac{1}{2}$`);
});
