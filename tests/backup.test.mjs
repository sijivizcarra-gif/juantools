import test from 'node:test';
import assert from 'node:assert/strict';
import { backupText, copyNote, noteSize, readBackup, SYNC_LIMIT } from '../src/math/backup.ts';

const pic = 'data:image/jpeg;base64,AAAA';
const note = (extra = {}) => ({ id: 'n1', name: 'Algebra', updated: 1, pages: [{ id: 'p1', w: 800, h: 1130, paper: 'grid', items: [{ t: 'photo', id: 'a1', color: '#000', size: 0, pts: [0, 0], w: 100, h: 100, crop: [0, 0, 1, 1] }, { t: 'text', color: '#000', size: 20, pts: [5, 5], text: 'hi' }], bg: 'a2' }], ...extra });

test('a backup reads back to the same note', () => {
  const text = backupText(note(), { a1: pic, a2: pic });
  const b = readBackup(text);
  assert.equal(b.note.name, 'Algebra');
  assert.equal(b.pictures.a1, pic);
});
test('a file that is not a backup is refused', () => {
  assert.throws(() => readBackup('hello'), /not a valid JuanTools backup/);
  assert.throws(() => readBackup(JSON.stringify({ format: 'other', version: 1 })), /not a valid JuanTools backup/);
});
test('a backup from a newer version asks for an update', () => {
  assert.throws(() => readBackup(JSON.stringify({ format: 'juantools-note', version: 99, note: note(), pictures: {} })), /newer JuanTools/);
});
test('a missing picture is reported before anything is saved', () => {
  assert.throws(() => readBackup(JSON.stringify({ format: 'juantools-note', version: 1, note: note(), pictures: { a1: pic } })), /missing/);
});
test('importing makes a copy with new ids and never reuses the old ones', () => {
  const b = readBackup(backupText(note(), { a1: pic, a2: pic }));
  const c = copyNote(b);
  assert.notEqual(c.note.id, 'n1');
  assert.equal(c.note.name, 'Algebra (copy)');
  const ids = c.note.pages[0].items.filter(i => i.t === 'photo').map(i => i.id);
  assert.ok(!ids.includes('a1'));
  assert.ok(c.note.pages[0].bg !== 'a2');
  assert.equal(Object.keys(c.pictures).length, 2);
});
test('a note close to the sync limit warns at 80 percent', () => {
  const big = note({ name: 'x'.repeat(Math.floor(SYNC_LIMIT * 0.85)) });
  const s = noteSize(big);
  assert.equal(s.warn, true);
  assert.equal(s.over, false);
  assert.equal(noteSize(note()).warn, false);
});
