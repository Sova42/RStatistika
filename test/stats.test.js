import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, toDataset, toNumber } from '../src/csv.js';
import { summary, quantile } from '../src/stats/descriptive.js';
import { welchT, pairedT, mannWhitney, oneWayAnova } from '../src/stats/tests.js';

const close = (x, y, tol = 1e-4) => assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
const a = [5.1, 4.9, 6.2, 5.8, 6.0, 5.5, 5.3], b = [6.5, 7.1, 6.8, 7.4, 6.9, 7.7, 6.6, 7.0], c = [8.1, 7.9, 8.8, 9.0, 8.5];

test('CSV: strednik, desetinna carka, uvozovky', () => {
  const rows = parseCSV('\uFEFFskupina;hodnota\n"A";1,5\n"B";2,5\n');
  assert.deepEqual(rows[0], ['skupina', 'hodnota']);
  const ds = toDataset(rows);
  assert.equal(ds.columns[1].type, 'numeric');
  assert.deepEqual(ds.columns[1].values, [1.5, 2.5]);
  assert.equal(ds.columns[0].type, 'categorical');
});

test('toNumber: chybejici hodnoty', () => {
  assert.ok(Number.isNaN(toNumber('NA')));
  assert.equal(toNumber('1 234,5'), 1234.5);
});

test('quantile a summary (R type 7)', () => {
  assert.equal(quantile([1, 2, 3, 4], 0.25), 1.75);
  const s = summary([1, 2, 3, 4, NaN]);
  assert.equal(s.n, 4); assert.equal(s.missing, 1); assert.equal(s.median, 2.5);
});

test('Welch t-test odpovida SciPy', () => {
  const r = welchT(a, b);
  close(r.t, -6.342054); close(r.df, 11.791496); close(r.p, 0.000040, 1e-5);
});

test('Parovy t-test odpovida SciPy', () => {
  const r = pairedT(a, b.slice(0, 7));
  close(r.t, -6.370854); close(r.p, 0.000703, 1e-5);
});

test('Mann-Whitney odpovida SciPy (asymptoticky)', () => {
  const r = mannWhitney(a, b);
  close(r.p, 0.001460, 2e-3);
});

test('ANOVA odpovida SciPy', () => {
  const r = oneWayAnova([a, b, c]);
  close(r.F, 63.703773, 1e-3); close(r.p, 0.00000001, 1e-6);
});
