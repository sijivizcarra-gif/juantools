import test from 'node:test';
import assert from 'node:assert/strict';
import { styleRule } from '../api/generate.ts';

test('no style leaves the Recall prompt unchanged', () => {
  assert.equal(styleRule(undefined), '');
  assert.equal(styleRule('mixed'), '');
  assert.match(styleRule('word'), /word problem/);
  assert.match(styleRule('equations'), /equation/);
});
