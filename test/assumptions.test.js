import test from 'node:test';
import assert from 'node:assert/strict';
import { shapiroWilk, levene, kruskalWallis } from '../src/stats/assumptions.js';
import { permutationTest } from '../src/stats/smallsample.js';
import { chi2Sf } from '../src/stats/extra.js';

const close = (x, y, tol = 1e-4) => assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
const g1 = [5.1, 4.9, 6.2, 5.8, 6.0, 5.5, 5.3], g2 = [6.5, 7.1, 6.8, 7.4, 6.9, 7.7, 6.6, 7.0], g3 = [8.1, 7.9, 8.8, 9.0, 8.5, 8.1];

test('chi2Sf', () => close(chi2Sf(5.991464547, 2), 0.05, 1e-6));

test('Shapiro-Wilk odpovida SciPy', () => {
  const cases = [
    [[2.1, 3.4, 1.9, 5.6, 4.4, 3.8, 2.7], 0.956119, 0.784829],
    [[10.69, 11.64, 10.66, 7.39, 11.81, 10.89, 8.93, 11.16, 10.73, 10.59, 10.06, 11.09, 8.53, 9.67, 9.04, 11.2, 10.08, 9.42, 8.44, 9.49, 10.02, 9.45, 12.59, 12.01, 4.58], 0.908343, 0.027996],
    [[1, 2, 3], 1.000000, 1.000000],
    [[1.2, 1.5, 1.7, 2.9, 3.1, 9.8, 2.2, 1.1, 1.9], 0.627033, 0.000199],
  ];
  for (const [x, w, p] of cases) { const r = shapiroWilk(x); close(r.W, w, 1e-4); close(r.p, p, 2e-3); }
});

test('Kruskal-Wallis odpovida SciPy', () => {
  const r = kruskalWallis([g1, g2, g3]);
  close(r.H, 17.738791, 1e-4); close(r.p, 0.00014063, 1e-6);
});

test('Levene (median) odpovida SciPy', () => {
  const r = levene([g1, g2, g3]);
  close(r.F, 0.279340, 1e-4); close(r.p, 0.759501, 1e-4);
});

test('Permutacni test: presny pocet permutaci a p-hodnota', () => {
  const r = permutationTest([3.1, 4.2, 2.8, 5.0, 3.9], [5.5, 6.1, 4.8, 7.2, 6.6, 5.9]);
  assert.equal(r.exact, true); assert.equal(r.permutations, 462);
  close(r.p, 0.00649351, 1e-7);
});
