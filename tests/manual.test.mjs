import test from 'node:test';
import assert from 'node:assert/strict';
import { buildManualPrompt, chunkPages, coverageReport, extractKeyTerms, parsePastedReply } from '../src/lib/manual.ts';
import { cleanPasted, looksTruncated } from '../src/lib/pasted.ts';

const doc = { pages: [
  { n: 1, text: 'Photosynthesis is the process plants use to make food. Photosynthesis needs light.\nDeoxyribonucleic acid (DNA) is the genetic material. The mitochondrion is an organelle.' },
  { n: 2, text: 'PHOTOSYNTHESIS happens in the **Chloroplast**. ang mga ito ay mahalaga. Light drives photosynthesis.' },
] };

test('small and packed chunks keep page numbers', () => {
  assert.equal(chunkPages(doc.pages).length, 1);
  const c = chunkPages([1, 2, 3].map(n => ({ n, text: 'x'.repeat(50) })), 140);
  assert.deepEqual(c.map(x => [x.pageFrom, x.pageTo, x.total]), [[1, 2, 2], [3, 3, 2]]);
});
test('a huge page is split and nothing is lost (old slice(0, 30_000) bug)', () => {
  const pages = [{ n: 1, text: Array.from({ length: 300 }, (_, i) => `Fact ${i}. ${'word '.repeat(20)}`).join('\n\n') }, { n: 2, text: 'THE LAST PAGE' }, { n: 3, text: '  ' }];
  const c = chunkPages(pages, 12_000);
  assert.ok(pages[0].text.length > 30_000 && c.length > 2);
  assert.ok(c.every(x => x.chars <= 12_000));
  const joined = n => c.flatMap(x => x.pages).filter(p => p.n === n).map(p => p.text).join('');
  assert.equal(joined(1), pages[0].text);
  assert.equal(joined(2), 'THE LAST PAGE');
});
test('key terms: ranking, acronym, stopwords, casing', () => {
  const t = extractKeyTerms(doc);
  assert.equal(t[0].term, 'Photosynthesis');
  assert.ok(t[0].core);
  assert.ok(t.some(x => x.term === 'Deoxyribonucleic acid (DNA)'));
  assert.ok(!t.some(x => /^(the|ang|mga|ito)\b/i.test(x.term)));
  assert.equal(t.filter(x => x.term.toLowerCase() === 'photosynthesis').length, 1);
});
test('coverage looks at question, answer and statement', () => {
  const k = ['Alpha', 'Beta', 'Gamma'].map(term => ({ term }));
  const r = coverageReport(k, [{ q: 'What is alpha?', a: 'x' }, { q: 'Which?', a: 'Beta' }]);
  assert.deepEqual([r.covered.map(x => x.term), r.missing.map(x => x.term)], [['Alpha', 'Beta'], ['Gamma']]);
});
test('prompt has the part, terms, real rules and the last page', () => {
  const p = buildManualPrompt({ slot: 'choice', count: 5, difficulty: 'Normal', chunk: chunkPages(doc.pages)[0], keyTerms: extractKeyTerms(doc), avoid: [] });
  for (const s of ['Part 1 of 1', 'IMPORTANT TERMS', 'Photosynthesis', 'all of the above', 'Light drives photosynthesis.']) assert.ok(p.includes(s), s);
});
test('fenced, bare array, prose and cut-off replies', () => {
  const item = { q: 'What makes food?', a: 'Plants', wrong: ['a', 'b', 'c'], page: 1 };
  const json = JSON.stringify({ items: [item, { q: 'bad' }] });
  for (const reply of ['```json\n' + json + '\n```', 'Sure!\n' + JSON.stringify([item, { q: 'bad' }]) + '\nGood luck.', `Here: ${json} Done`]) {
    const r = parsePastedReply(reply, 'choice', new Set([1]), 5);
    assert.deepEqual([r.items.length, r.dropped], [1, 1]);
    assert.ok(JSON.parse(cleanPasted(reply)).items);
  }
  assert.ok(looksTruncated(json.slice(0, -8)));
  // A cut-off reply keeps its complete items and reports the rest as dropped.
  const cut = parsePastedReply(json.slice(0, -8), 'choice', new Set([1]), 5);
  assert.deepEqual([cut.items.length, cut.error], [1, undefined]);
});
