import test from 'node:test';
import assert from 'node:assert/strict';
import { uncoveredPages } from '../src/lib/manual.ts';

test('every page with text must have at least one question', () => {
  const pages = [{ n: 1, text: 'a' }, { n: 2, text: 'b' }, { n: 3, text: '   ' }, { n: 4, text: 'd' }];
  assert.deepEqual(uncoveredPages(pages, [{ page: 1 }, { page: 4 }]).map(p => p.n), [2]);
  assert.deepEqual(uncoveredPages(pages, []).map(p => p.n), [1, 2, 4]);
  assert.deepEqual(uncoveredPages(pages, [{ page: 1 }, { page: 2 }, { page: 4 }]), []);
});
