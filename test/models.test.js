import test from 'node:test';
import assert from 'node:assert/strict';
import { oneSampleT, rmAnova, friedmanTest, permutationRM, twoWayAnova, rmResiduals } from '../src/stats/models.js';

const close = (x, y, tol = 1e-6) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} != ${y}`);
const RM = [[10.05, 9.94, 10.89, 11.55], [9.63, 10.47, 10.25, 10.85], [8.8, 10.01, 9.99, 11.06], [9.19, 9.42, 8.75, 10.04], [9.52, 10.0, 9.68, 10.51], [8.52, 9.0, 10.44, 9.8], [10.04, 10.9, 10.67, 11.2], [11.4, 11.77, 11.63, 12.58], [10.19, 9.13, 10.84, 10.77], [9.06, 10.78, 10.66, 9.98], [10.53, 11.18, 11.3, 12.03], [10.32, 11.09, 11.98, 11.22]];
const RS = [[5.1, 6.0, 7.2], [4.8, 5.9, 6.1], [6.2, 6.1, 8.0], [5.5, 6.8, 7.4], [4.9, 6.3, 6.9]];
const RT = [[1, 2, 2, 3], [2, 2, 3, 4], [1, 3, 3, 3], [2, 1, 3, 4], [1, 2, 4, 4], [2, 3, 3, 5], [1, 2, 3, 4], [3, 3, 4, 4], [2, 2, 2, 5], [1, 3, 4, 4]];
const KOR = [-0.25, -1.75, -1.5, -5.75, 2.75, 1.5, -1.5, 0.75, -0.25, -1.75, 1.25, -1.25, -1.5, -2.25, 0.25, -1.0, 0.25, -2.0, -0.5, -2.5, 1.0, -0.25, 0, 0, -2.75, 0.75, 3.25, -4.0, -4.25, -3.75];
const A1 = ["mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari"], B1 = ["den", "den", "den", "den", "den", "soumrak", "soumrak", "soumrak", "soumrak", "soumrak", "noc", "noc", "noc", "noc", "noc", "den", "den", "den", "den", "den", "soumrak", "soumrak", "soumrak", "soumrak", "soumrak", "noc", "noc", "noc", "noc", "noc"], Y1 = [4.51, 4.98, 4.93, 4.32, 4.4, 4.82, 5.2, 4.98, 5.26, 4.35, 6.25, 5.67, 5.94, 5.65, 5.57, 3.86, 3.99, 3.63, 3.65, 3.94, 3.9, 3.67, 4.34, 3.97, 3.53, 5.22, 5.34, 5.08, 4.98, 5.51];
const A2 = ["a1", "a1", "a1", "a1", "a1", "a1", "a1", "a1", "a1", "a1", "a2", "a2", "a2", "a2", "a2", "a2", "a2", "a2", "a3", "a3", "a3", "a3", "a3", "a3", "a3"], B2 = ["x", "x", "x", "x", "y", "y", "y", "y", "y", "y", "x", "x", "x", "y", "y", "y", "y", "y", "x", "x", "x", "x", "x", "y", "y"], Y2 = [10.72, 9.81, 9.41, 10.31, 11.57, 10.76, 11.44, 11.83, 10.83, 10.35, 11.28, 11.2, 11.88, 10.97, 11.47, 11.33, 10.61, 12.1, 13.42, 12.41, 14.11, 13.66, 13.5, 14.32, 14.76];

test('oneSampleT odpovida SciPy (ttest_1samp)', () => {
  const r = oneSampleT(KOR, 0);
  close(r.t, -2.4250931054287204); assert.equal(r.df, 29); close(r.p, 0.02176199461616423);
  const s = oneSampleT(KOR, -1.0);
  close(s.t, 0.26945478949207996); close(s.p, 0.7894877560432283);
});

test('rmAnova: F, p a epsilon Greenhouse-Geissera odpovidaji statsmodels / vlastnim cislum', () => {
  const refs = [[RM, 13.689400580163463, 5.741466102377615e-06, 0.84534098453613, 2.4901947313777736e-05], [RS, 27.635150166852043, 0.00025559971427980367, 0.6756872446424557, 0.0020073084988460727], [RT, 26.504587155963293, 3.344644481752395e-08, 0.8318280473289921, 3.860381200551207e-07]];
  for (const [M, F, p, eps, pGG] of refs) {
    const r = rmAnova(M);
    close(r.F, F, 1e-7); close(r.p, p, 1e-6); close(r.epsilon, eps, 1e-7); close(r.pGG, pGG, 1e-5);
    assert.equal(r.df1, M[0].length - 1);
  }
});

test('friedmanTest odpovida SciPy (i se shodami)', () => {
  const refs = [[RM, 19.900000000000006, 0.00017803778428312757], [RS, 8.400000000000006, 0.01499557682047766], [RT, 24.388235294117635, 2.0725970371356543e-05]];
  for (const [M, c, p] of refs) { const r = friedmanTest(M); close(r.chi2, c, 1e-9); close(r.p, p, 1e-6); }
});

test('permutationRM: presne p-hodnoty odpovidaji uplnemu vycerpani v Pythonu', () => {
  const a = permutationRM(RS);
  assert.equal(a.exact, true); assert.equal(a.permutations, 7776); close(a.p, 0.0015432098765432098, 1e-12);
  const b = permutationRM(RS.slice(0, 4));
  assert.equal(b.permutations, 1296); close(b.p, 0.009259259259259259, 1e-12);
});

test('permutationRM: Monte Carlo pro velky pocet permutaci', () => {
  const r = permutationRM(RM, { iterations: 4000 });
  assert.equal(r.exact, false); assert.ok(r.p > 0 && r.p < 0.01);
});

test('rmResiduals ma nulovy soucet', () => {
  close(rmResiduals(RM).reduce((s, v) => s + v, 0), 0, 1e-9);
});

test('twoWayAnova: typ III shodny se statsmodels (vyvazeny navrh)', () => {
  const r = twoWayAnova(Y1, A1, B1);
  const ref = {"A": {"ss": 4.97761333333334, "df": 1.0, "F": 63.09428541248556, "p": 3.5794578238024254e-08}, "B": {"ss": 9.916406666666694, "df": 2.0, "F": 62.84825182211911, "p": 2.883998413391045e-10}, "AB": {"ss": 0.25312666666666633, "df": 2.0, "F": 1.6042674553712877, "p": 0.22185693836693618}, "err": {"ss": 1.8934, "df": 24.0}};
  assert.equal(r.balanced, true);
  for (const row of r.rows) { const e = ref[row.term]; close(row.ss, e.ss, 1e-7); assert.equal(row.df, e.df); close(row.F, e.F, 1e-6); close(row.p, e.p, 1e-5); }
  close(r.error.ss, ref.err.ss, 1e-7); assert.equal(r.error.df, ref.err.df);
});

test('twoWayAnova: typ III shodny se statsmodels (nevyvazeny navrh 3 x 2)', () => {
  const r = twoWayAnova(Y2, A2, B2);
  const ref = {"A": {"ss": 42.19428877165505, "df": 2.0, "F": 69.27782080857929, "p": 1.8729949311060766e-09}, "B": {"ss": 2.4979252693603047, "df": 1.0, "F": 8.202570738446292, "p": 0.009932794646060021}, "AB": {"ss": 1.9515368618242261, "df": 2.0, "F": 3.2041829581831536, "p": 0.0632237460068739}, "err": {"ss": 5.786061666666667, "df": 19.0}};
  assert.equal(r.balanced, false); assert.equal(r.minCell, 2);
  for (const row of r.rows) { const e = ref[row.term]; close(row.ss, e.ss, 1e-7); close(row.F, e.F, 1e-6); close(row.p, e.p, 1e-5); }
  close(r.error.ss, ref.err.ss, 1e-7);
});

test('twoWayAnova: model bez interakce', () => {
  const r = twoWayAnova(Y1, A1, B1, { interaction: false });
  const ref = {"A": {"ss": 4.977613333333334, "df": 1.0, "F": 60.29179542765215, "p": 3.0811871625391146e-08}, "B": {"ss": 9.916406666666672, "df": 2.0, "F": 60.05669003257982, "p": 1.7934269283687052e-10}, "err": {"ss": 2.146526666666666, "df": 26.0}};
  assert.deepEqual(r.rows.map(x => x.term), ['A', 'B']);
  for (const row of r.rows) { const e = ref[row.term]; close(row.ss, e.ss, 1e-7); close(row.F, e.F, 1e-6); close(row.p, e.p, 1e-5); }
  assert.equal(r.error.df, ref.err.df);
});

test('twoWayAnova: chybejici kombinace urovni vyvola chybu', () => {
  assert.throws(() => twoWayAnova([1, 2, 3, 4, 5], ['a', 'a', 'b', 'b', 'a'], ['x', 'y', 'x', 'x', 'x']), /singulární|Nedostatek/);
});
