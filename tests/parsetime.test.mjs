import test from 'node:test';
import assert from 'node:assert';
import { parseTime } from '../src/lib/parseTime.ts';
test('typed times', () => {
  assert.equal(parseTime('7'), '07:00');
  assert.equal(parseTime('730'), '07:30');
  assert.equal(parseTime('1:00'), '13:00');
  assert.equal(parseTime('1330'), '13:30');
  assert.equal(parseTime('12', false), '00:00');
  assert.equal(parseTime('775'), '');
});
