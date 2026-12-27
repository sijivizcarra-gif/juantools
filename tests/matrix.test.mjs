import test from 'node:test';
import assert from 'node:assert/strict';
import { solveMatrix, vector } from '../src/math/juancalc/matrix.js';
import { validateWorkspace } from '../api/generate.ts';

const M = { MatA: '[x,2;3,4]', MatB: '[1,y;0,1]', MatC: '[5,7;3,z]', MatD: '[1,2;3,4]', VctA: '[1,0,0]', VctB: '[0,1,0]', VctC: '[x,y]', VctD: '[2,3]' };
test('matrix equations', () => {
  assert.equal(solveMatrix('MatA+MatB=MatC', M), 'x = 4\ny = 5\nz = 5');
  assert.equal(solveMatrix('MatD*VctC=VctD', M), 'x = -1\ny = 1.5');
  assert.match(solveMatrix('MatD=MatD', M), /^True/);
  assert.match(solveMatrix('MatA=MatD*2', M), /^No solution/);
  assert.match(solveMatrix('x+y=z', M), /^Many/);
  assert.match(solveMatrix('x^2=4', M), /x = 2\nor\nx = -2|x = -2\nor\nx = 2/);
  assert.throws(() => solveMatrix('MatD=VctD', M), /Sizes/);
  assert.throws(() => solveMatrix('MatD', M));
});
test('vector operations', () => {
  assert.equal(vector('dot', M.VctA, M.VctB), '0');
  assert.equal(vector('cross', M.VctA, M.VctB), '[0, 0, 1]');
  assert.equal(vector('angle', M.VctA, M.VctB), '90°');
  assert.throws(() => vector('cross', M.VctD, M.VctD));
});
test('workspace problems need no choices and forgive the page number', () => {
  const got = validateWorkspace([{ q: 'Find the area of a circle of radius 2 m.', a: '4π m²', explanation: ['1. A = πr²', '2. A = 4π'], page: 9 }], new Set([1]), 5);
  assert.equal(got.length, 1);
  assert.equal(got[0].page, 1);
});
