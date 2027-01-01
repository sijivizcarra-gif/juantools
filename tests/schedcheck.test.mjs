import test from 'node:test';
import assert from 'node:assert/strict';
import { detect, withCheck } from '../src/lib/schedLayout.ts';
import { review } from '../src/lib/schedReview.ts';
import { parseLines } from '../src/lib/schedParse.ts';
const NOW = new Date(2026, 11, 31);
test('a row the second read does not confirm is flagged, and not silently kept', () => {
  const first = detect([], [], 'Math MWF 8:00-9:00 Rm 204\nPhysics T.TH 1:00-2:30 PM Lab 1', NOW);
  const second = parseLines('Math MWF 8:00-9:00 Rm 204', NOW); // the second read missed Physics
  const r = withCheck(first, second);
  assert.equal(r.items.length, first.items.length);
  const physics = r.items.findIndex(f => f.subject === 'Physics');
  assert.equal(r.items[physics].agree, false);
  assert.ok(r.problems.some(p => p.index === physics && p.reasons.includes('the two OCR reads disagree on this row')));
  const rows = r.items.map((f, i) => ({ ...f, id: String(i), keep: true }));
  assert.ok(review(rows).flagged >= 1);
  assert.equal(review(rows).canSave, false);
});
test('rows both reads agree on stay clean', () => {
  const text = 'Math MWF 8:00-9:00 Rm 204\nPhysics T.TH 1:00-2:30 PM Lab 1';
  const r = withCheck(detect([], [], text, NOW), parseLines(text, NOW));
  assert.ok(r.items.every(f => f.agree === true));
  assert.equal(r.problems.length, 0);
});
