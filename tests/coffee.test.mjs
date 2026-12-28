import test from 'node:test';
import assert from 'node:assert/strict';
import { MY_QR, crc16, fields, withAmount } from '../src/lib/qrph.ts';
import { qrMatrix } from '../src/lib/qr.ts';

test('the amount QR keeps the account and has a correct checksum', () => {
  assert.equal(crc16(MY_QR.slice(0, -4)), MY_QR.slice(-4));
  const out = withAmount(50), get = Object.fromEntries(fields(out)), old = Object.fromEntries(fields(MY_QR));
  assert.equal(get['54'], '50.00'); assert.equal(get['01'], '12'); assert.equal(get['27'], old['27']);
  assert.equal(crc16(out.slice(0, -4)), out.slice(-4));
  for (const bad of [0, -1, 1.5, 50001, NaN]) assert.throws(() => withAmount(bad));
});

test('QR grid has the right size', () => {
  const grid = qrMatrix(withAmount(100));
  assert.equal((grid.length - 17) % 4, 0);
  assert.ok(grid.every(row => row.length === grid.length));
});
