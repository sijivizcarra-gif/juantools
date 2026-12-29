import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, merge } from '../src/lib/syncRule.ts';
test('a missing server row never deletes local data', () => { assert.equal(decide('a', undefined, 'a'), 'push'); assert.equal(decide('a', 'gone', 'a'), 'pull'); });
test('cleared phone restores, new items merge', () => { assert.equal(decide(undefined, 'a', undefined), 'pull'); assert.equal(decide('a', 'b', undefined), 'merge'); assert.equal(decide(undefined, 'a', 'a'), 'push'); });
test('merge keeps both lists, account wins', () => assert.equal(merge('[{"id":1,"a":1},{"id":2}]', '[{"id":1,"a":2}]'), '[{"id":1,"a":2},{"id":2}]'));
