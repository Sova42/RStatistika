import test from 'node:test';
import assert from 'node:assert/strict';
import { tukeyHSD, gamesHowell, welchAnova, ptukey, qtukey, renderPostHoc } from '../src/stats/posthoc.js';
import { analyze } from '../src/wizard.js';

const close = (x, y, tol = 1e-4) => assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
const A = [7.1, 9.8, 6.4, 8.9, 10.5], B = [9.2, 11.6, 8.1, 12.4, 10.0], C = [10.8, 13.9, 9.6, 12.1, 14.3];
const G2 = [[1.2, 1.5, 1.1, 1.9, 1.4, 1.6, 1.3], [2.9, 3.8, 2.2, 4.9, 3.1, 2.7, 4.4, 3.6], [2.0, 2.4, 2.2, 2.6, 2.1, 2.3]];
const G3 = [[10.09, 9.74, 9.79, 8.78, 10.9, 10.57, 9.84, 10.39, 10.14, 9.72, 10.49, 9.84], [10.01, 8.62, 12.36, 10.7, 12.64, 9.18, 11.38, 8.32, 13.52, 11.56, 11.99, 12.23], [13.29, 14.55, 15.44, 12.85, 12.79, 12.95, 14.59, 14.09, 14.75, 14.51, 14.15, 14.2]], H3 = [[9.35, 9.83, 11.66, 10.66, 8.36, 9.99, 9.38, 10.15, 8.39, 10.24, 10.24, 11.58], [11.82, 12.01, 10.01, 13.75, 9.58, 12.6, 11.17, 10.62, 10.84, 10.83, 11.88, 11.39], [14.48, 11.17, 13.0, 12.11, 13.78, 10.88, 12.66, 13.21, 11.52, 13.99, 13.18, 14.01]];
const mk = g => g.map((v, i) => ({ name: 'G' + (i + 1), values: v }));

function dsOf(groups) {
  const g = [], x = [];
  groups.forEach((v, i) => v.forEach(val => { g.push('S' + (i + 1)); x.push(val); }));
  return { columns: [{ name: 'g', type: 'categorical', values: g }, { name: 'x', type: 'numeric', values: x }] };
}
const design = { goal: 'multi', valueCol: 'x', groupCol: 'g' };

test('ptukey / qtukey odpovida SciPy', () => {
  close(ptukey(3.5, 3, 12), 0.93000451, 2e-5);
  close(qtukey(0.95, 3, 12), 3.772929, 1e-3);
});

test('Tukey HSD (NIBUT, MM_1.10) odpovida SciPy a slidum', () => {
  const ref = [[-1.7200000000000006, 0.33372346917631546, -4.818093166276995, 1.3780931662769942], [-3.6000000000000014, 0.023171670791047427, -6.698093166276996, -0.5019068337230066], [-1.8800000000000008, 0.27559279770589484, -4.978093166276995, 1.218093166276994]];
  const r = tukeyHSD(mk([A, B, C])).rows;
  r.forEach((row, i) => {
    close(row.diff, ref[i][0], 1e-9); close(row.p, ref[i][1], 2e-5);
    close(row.lo, ref[i][2], 2e-3); close(row.hi, ref[i][3], 2e-3);
  });
  close(r[1].p, 0.023, 5e-4);
});

test('Games-Howell odpovida referencnimu vypoctu (SciPy studentized_range)', () => {
  const ref = [[-2.0214285714285714, 0.0006643800051331361, -2.9689114124787954, -1.0739457303783473, 8.393405674187328], [-0.8380952380952384, 0.0001772673911193401, -1.201776620919704, -0.4744138552707728, 10.97176630724335], [1.1833333333333331, 0.017550555702361414, 0.23861478971414773, 2.1280518769525187, 8.044894839104204]];
  gamesHowell(mk(G2)).rows.forEach((row, i) => {
    close(row.diff, ref[i][0], 1e-9); close(row.p, ref[i][1], 2e-5);
    close(row.lo, ref[i][2], 2e-3); close(row.hi, ref[i][3], 2e-3); close(row.df, ref[i][4], 1e-6);
  });
});

test('Welchova ANOVA odpovida statsmodels (a slidum: p = 0,055)', () => {
  let r = welchAnova(mk([A, B, C]));
  close(r.F, 4.250117, 1e-4); close(r.df2, 7.970757, 1e-4); close(r.p, 0.055428, 1e-5);
  r = welchAnova(mk(G2));
  close(r.F, 28.929268, 1e-3); close(r.df2, 11.594933, 1e-4); close(r.p, 0.00003111, 1e-7);
});

test('Wizard: 3 x 5, vyvazene -> permutacni F + Tukey HSD', () => {
  const r = analyze(dsOf([A, B, C]), design);
  assert.equal(r.recommendation.method, 'ANOVA - permutační F-test');
  assert.equal(r.postHoc.method, 'Tukey HSD');
  close(r.postHoc.rows[1].p, 0.0232, 5e-4);
});

test('Wizard: nevyvazene skupiny -> Games-Howell', () => {
  const r = analyze(dsOf(G2), design);
  assert.equal(r.postHoc.method, 'Games-Howell');
  assert.equal(r.postHoc.rows.length, 3);
});

test('Wizard: n = 12, nestejne rozptyly -> Welchova ANOVA + Games-Howell', () => {
  const r = analyze(dsOf(G3), design);
  assert.equal(r.recommendation.method, 'ANOVA - Welch');
  close(r.result.statistic.F, 90.004074, 1e-3);
  assert.ok(r.result.p < 1e-8);
  assert.equal(r.postHoc.method, 'Games-Howell');
});

test('Wizard: n = 12, shodne rozptyly -> ANOVA + Tukey HSD', () => {
  const r = analyze(dsOf(H3), design);
  assert.equal(r.recommendation.method, 'ANOVA - klasická (Fisher)');
  assert.equal(r.postHoc.method, 'Tukey HSD');
  const ref = [0.012877673486322516, 1.5680458246292162e-06, 0.008831049178859351];
  r.postHoc.rows.forEach((row, i) => close(row.p, ref[i], 2e-5));
});

test('Wizard: nevyznamny vysledek -> bez post-hoc', () => {
  const r = analyze(dsOf([[5.1, 4.9, 5.3, 5.0, 5.2], [5.0, 5.2, 4.9, 5.1, 5.3], [5.2, 5.0, 5.1, 4.9, 5.0]]), design);
  assert.equal(r.postHoc, undefined);
});

test('renderPostHoc: tabulka a escapovani', () => {
  const r = analyze(dsOf([A, B, C]), design);
  r.postHoc.rows[0].a = '<x>';
  const html = renderPostHoc(r);
  assert.ok(html.includes('Tukey HSD') && html.includes('&lt;x&gt;') && !html.includes('<x>'));
  assert.equal(renderPostHoc({}), '');
});
