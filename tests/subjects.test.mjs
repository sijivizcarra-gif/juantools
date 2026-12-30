import test from 'node:test';
import assert from 'node:assert/strict';
import { dueCards, folderOf } from '../src/lib/subjects.ts';
import { merge } from '../src/lib/syncRule.ts';

test('old lessons and lessons of a deleted folder are in No folder', () => {
  const subjects = [{ id: 'a', name: 'Math', color: '#fff' }];
  assert.equal(folderOf('x', {}, subjects), '');
  assert.equal(folderOf('x', { x: 'gone' }, subjects), '');
  assert.equal(folderOf('x', { x: 'a' }, subjects), 'a');
});
test('due cards skip new and future cards', () => {
  const cards = [{ status: 'new', due: 0 }, { status: 'known', due: 50 }, { status: 'known', due: 500 }];
  assert.equal(dueCards(cards, 100).length, 1);
});
test('folders from two devices are both kept at login', () => {
  const out = JSON.parse(merge(JSON.stringify([{ id: 'a' }]), JSON.stringify([{ id: 'b' }])));
  assert.equal(out.length, 2);
});
