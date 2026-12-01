import test from 'node:test';
import assert from 'node:assert/strict';
import { dunnTest, holm } from '../src/stats/dunn.js';
import { renderPostHoc, tukeyHSD } from '../src/stats/posthoc.js';
import { analyze } from '../src/wizard.js';

const close = (x, y, tol = 1e-4) => assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
const D1 = [[1, 2, 2, 3, 4], [3, 5, 5, 6, 7, 8], [6, 8, 9, 9, 10, 12, 13]];
const K = [[2.25, 3.45, 2.22, 0.51, 3.72, 2.46, 1.02, 2.78, 2.29, 2.15, 1.69, 2.7], [2.09, 3.5, 2.63, 6.95, 4.2, 3.12, 2.01, 3.22, 4.09, 3.16, 13.0, 10.03], [0.87, 1.82, 8.52, 6.82, 12.09, 12.13, 67.09, 3.67, 7.1, 62.71, 17.85, 18.12]];
const S = [[3.71, 5.69, 3.66, 0.84, 6.14, 4.06, 1.68, 4.59, 3.77, 3.54, 2.79, 4.45], [1.4, 2.35, 1.76, 4.66, 2.82, 2.09, 1.34, 2.16, 2.74, 2.12, 8.71, 6.73], [0.24, 0.5, 2.32, 1.86, 3.29, 3.31, 18.28, 1.0, 1.94, 17.09, 4.86, 4.94]];
const mk = g => g.map((v, i) => ({ name: 'G' + (i + 1), values: v }));
function dsOf(groups) {
  const g = [], x = [];
  groups.forEach((v, i) => v.forEach(val => { g.push('S' + (i + 1)); x.push(val); }));
  return { columns: [{ name: 'g', type: 'categorical', values: g }, { name: 'x', type: 'numeric', values: x }] };
}
const design = { goal: 'multi', valueCol: 'x', groupCol: 'g' };

test('Holmova korekce odpovida statsmodels', () => {
  const r = holm([0.01, 0.04, 0.03, 0.2]);
  [0.04, 0.09, 0.09, 0.2].forEach((v, i) => close(r[i], v, 1e-12));
});

test('Dunnuv test se shodami odpovida referenci (rankdata + Holm)', () => {
  const ref = [[-5.45, -1.6911693614535563, 0.09080446086292239, 0.09857071835997812], [-11.271428571428572, -3.6170014037083433, 0.00029803568816590435, 0.000894107064497713], [-5.821428571428571, -1.966114730705897, 0.04928535917998906, 0.09857071835997812]];
  const r = dunnTest(mk(D1)).rows;
  assert.equal(r.length, 3);
  r.forEach((row, i) => {
    close(row.diff, ref[i][0], 1e-9); close(row.z, ref[i][1], 1e-9);
    close(row.pRaw, ref[i][2], 1e-6); close(row.p, ref[i][3], 1e-6);
  });
});

test('Wizard: sikma data, n = 12 -> Kruskal-Wallis + Dunnuv test', () => {
  const ref = [[-8.583333333333334, -1.9955844651022312, 0.04597917185961083, 0.09195834371922167], [-14.916666666666666, -3.4680545558572753, 0.0005242408484927467, 0.0015727225454782402], [-6.333333333333332, -1.4724700907550439, 0.14089397795134972, 0.14089397795134972]];
  const r = analyze(dsOf(K), design);
  assert.equal(r.recommendation.method, 'Kruskal-Wallisův test');
  assert.equal(r.postHoc.method, 'Dunnův test (Holmova korekce)');
  r.postHoc.rows.forEach((row, i) => close(row.p, ref[i][3], 1e-6));
  assert.ok(!r.notes.some(n => n.includes('Dunn')));
});

test('Wizard: Kruskal-Wallis nevyznamny -> bez post-hoc', () => {
  const r = analyze(dsOf(S), design);
  assert.equal(r.recommendation.method, 'Kruskal-Wallisův test');
  assert.equal(r.postHoc, undefined);
});

test('renderPostHoc: Dunn bez CI sloupce, Tukey s CI', () => {
  const d = renderPostHoc(analyze(dsOf(K), design));
  assert.ok(d.includes('p (Holm)') && d.includes('rozdíl průměrných pořadí') && !d.includes('% CI'));
  const t = renderPostHoc({ postHoc: { ...tukeyHSD(mk([[1, 2, 3, 4, 5], [3, 4, 5, 6, 7], [6, 7, 8, 9, 10]])), reason: 'x' } });
  assert.ok(t.includes('% CI') && t.includes('rozdíl průměrů'));
});
