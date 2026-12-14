import test from 'node:test';
import assert from 'node:assert/strict';
import { tukeyHSD, gamesHowell, welchAnova, ptukey, qtukey, renderPostHoc, pairwisePermutation, twoWayPostHoc } from '../src/stats/posthoc.js';
import { permutationTest } from '../src/stats/smallsample.js';
import { holm } from '../src/stats/dunn.js';
import { adjustedResiduals } from '../src/stats/categorical.js';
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

test('Wizard: 3 x 5, vyvazene -> permutacni F + parove permutacni testy (Holm)', () => {
  const r = analyze(dsOf([A, B, C]), design);
  assert.equal(r.recommendation.method, 'ANOVA - permutační F-test');
  assert.match(r.postHoc.method, /^Párové permutační testy \(přesné, Holmova korekce\)/);
  const raw = [[A, B], [A, C], [B, C]].map(([x, y]) => permutationTest(x, y).p);
  const adj = holm(raw);
  r.postHoc.rows.forEach((row, i) => { close(row.pRaw, raw[i], 1e-12); close(row.p, adj[i], 1e-12); });
  close(r.postHoc.rows[1].diff, -3.6, 1e-9);
});

test('Wizard: 3 x 5, zvolena klasicka ANOVA -> Tukey HSD', () => {
  const r = analyze(dsOf([A, B, C]), { ...design, method: 'anova' });
  assert.equal(r.postHoc.method, 'Tukey HSD');
  close(r.postHoc.rows[1].p, 0.0232, 5e-4);
});

test('pairwisePermutation: Holmova korekce nad presnymi p', () => {
  const r = pairwisePermutation(mk(G2));
  assert.equal(r.rows.length, 3);
  assert.deepEqual(r.rows.map(x => x.p), holm(r.rows.map(x => x.pRaw)));
  assert.ok(r.rows.every(x => x.p >= x.pRaw));
});

test('Wizard: nevyvazene skupiny, klasicka ANOVA -> Games-Howell', () => {
  const r = analyze(dsOf(G2), { ...design, method: 'anova' });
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
  const r = analyze(dsOf([A, B, C]), { ...design, method: 'anova' });
  r.postHoc.rows[0].a = '<x>';
  const html = renderPostHoc(r);
  assert.ok(html.includes('Tukey HSD') && html.includes('&lt;x&gt;') && !html.includes('<x>'));
  assert.equal(renderPostHoc({}), '');
});

// rychlost-cteni-osvetlenost-vek.csv; reference: lineární model v NumPy (kódování proti referenční úrovni, jiná parametrizace)
// a scipy.stats.studentized_range, shodně s R emmeans (Tukeyho korekce)
const RY = [176, 180, 176, 161, 151, 147, 138, 148, 188, 188, 185, 190, 148, 154, 151, 160, 191, 188, 184, 189, 169, 167, 181, 178];
const RA = RY.map((_, i) => ['300', '500', '750'][Math.floor(i / 8)]), RB = RY.map((_, i) => (i % 8 < 4 ? 'mladi' : 'starsi'));
const drop = new Set([0, 5, 6, 13, 22]), sub = v => v.filter((_, i) => !drop.has(i));
const check = (rows, ref) => { assert.equal(rows.length, ref.length); rows.forEach((r, i) => { close(r.diff, ref[i][0], 1e-6); close(r.p, ref[i][1], 2e-5); }); };

test('twoWayPostHoc: jednoduche efekty (vyvazeny navrh s interakci)', () => {
  const r = twoWayPostHoc(RY, RA, RB, { factor: 'A', simple: true });
  assert.deepEqual(r.rows.map(x => x.slice), ['mladi', 'mladi', 'mladi', 'starsi', 'starsi', 'starsi']);
  check(r.rows, [[-14.5, 0.0047084386], [-14.75, 0.0041003604], [-0.25, 0.9977915225], [-7.25, 0.1862341363], [-27.75, 4.223e-6], [-20.5, 0.0001728904]]);
  assert.equal(r.rows[0].df, 18);
});

test('twoWayPostHoc: marginalni prumery v modelu bez interakce', () => {
  check(twoWayPostHoc(RY, RA, RB, { interaction: false }).rows, [[-10.875, 0.014787973], [-21.25, 1.80758e-5], [-10.375, 0.020190809]]);
});

test('twoWayPostHoc: nevyvazeny navrh (odhadnute marginalni prumery, ne proste prumery)', () => {
  const y = sub(RY), a = sub(RA), b = sub(RB);
  check(twoWayPostHoc(y, a, b).rows, [[-9.458333, 0.0311482983], [-18.75, 0.0001854551], [-9.291667, 0.0199901839]]);
  check(twoWayPostHoc(y, a, b, { interaction: false }).rows, [[-10.37037, 0.0467275868], [-18.37037, 0.0008390361], [-8.0, 0.0989943712]]);
  check(twoWayPostHoc(y, a, b, { factor: 'B' }).rows, [[24.75, 2.9586e-7]]);
  check(twoWayPostHoc(y, a, b, { simple: true }).rows, [[-15.416667, 0.0072422334], [-15.666667, 0.0064793254], [-0.25, 0.9977092827], [-3.5, 0.7679687682], [-21.833333, 0.0020614839], [-18.333333, 0.0033610547]]);
});

test('Wizard: dvoufaktorova ANOVA s vyznamnou interakci -> jednoduche efekty', () => {
  const ds = { columns: [{ name: 'lx', type: 'categorical', values: RA }, { name: 'vek', type: 'categorical', values: RB }, { name: 'y', type: 'numeric', values: RY }] };
  const r = analyze(ds, { goal: 'twoway', valueCol: 'y', factorA: 'lx', factorB: 'vek' });
  assert.equal(r.postHoc.length, 1);
  assert.match(r.postHoc[0].title, /lx zvlášť v každé úrovni „vek“/);
  assert.equal(r.postHoc[0].rows.length, 6);
  const html = renderPostHoc(r);
  assert.ok(html.includes('<th>vek</th>') && html.includes('starsi'));
  const add = analyze(ds, { goal: 'twoway', valueCol: 'y', factorA: 'lx', factorB: 'vek', method: 'anova2add' });
  assert.equal(add.postHoc.length, 1);
  assert.match(add.postHoc[0].title, /^Post-hoc srovnání: lx \(Tukey HSD\)$/);
  assert.ok(add.notes.some(n => /„vek“ má jen 2 úrovně/.test(n)));
});

test('adjustedResiduals: Habermanova rezidua s Bonferroniho korekci (NumPy, SciPy)', () => {
  const r = adjustedResiduals([[12, 5, 13], [4, 15, 11], [19, 4, 7]]);
  const ref = [0.152894, -1.51695, 1.254843, -3.516566, 3.539549, 0.313711, 3.363671, -2.0226, -1.568554];
  const refP = [1, 1, 1, 0.00393452, 0.0036073, 1, 0.00692217, 0.38803002, 1];
  r.cells.forEach((c, i) => { close(c.residual, ref[i], 1e-5); close(c.p, refP[i], 1e-7); });
});

test('Wizard: kontingencni tabulka r x c -> post-hoc bunek, 2 x 2 bez post-hoc', () => {
  const rows = [['A', 'x', 12], ['A', 'y', 5], ['A', 'z', 13], ['B', 'x', 4], ['B', 'y', 15], ['B', 'z', 11], ['C', 'x', 19], ['C', 'y', 4], ['C', 'z', 7]];
  const f = [], g = [];
  rows.forEach(([p, q, n]) => { for (let i = 0; i < n; i++) { f.push(p); g.push(q); } });
  const ds = { columns: [{ name: 'f', type: 'categorical', values: f }, { name: 'g', type: 'categorical', values: g }] };
  const r = analyze(ds, { goal: 'cat', factorA: 'f', factorB: 'g' });
  assert.ok(r.result.p < 0.05);
  assert.equal(r.postHoc.cells.length, 9);
  assert.deepEqual([r.postHoc.cells[4].row, r.postHoc.cells[4].col], ['B', 'y']);
  const html = renderPostHoc(r);
  assert.ok(html.includes('upravené reziduum') && html.includes('ano, víc') && html.includes('ano, méně'));
  const two = { columns: [{ name: 'f', type: 'categorical', values: f.slice(0, 36) }, { name: 'g', type: 'categorical', values: g.slice(0, 36).map(v => (v === 'x' ? 'x' : 'y')) }] };
  assert.equal(analyze(two, { goal: 'cat', factorA: 'f', factorB: 'g' }).postHoc, undefined);
});

test('Wizard: blokovy navrh bez opakovani -> post-hoc jen pro zkoumany faktor, ne pro subjekty', () => {
  const P = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], T = ['G', 'B', 'I'], eff = { G: 0, B: 4, I: 1 };
  const pac = [], ton = [], y = [];
  P.forEach((p, i) => T.forEach((t, j) => { pac.push(p); ton.push(t); y.push(15 + 3 * i + eff[t] + [0.3, -0.2, 0.1][(i + j) % 3]); }));
  const ds = { columns: [{ name: 'pacient', type: 'categorical', values: pac }, { name: 'tonometr', type: 'categorical', values: ton }, { name: 'y', type: 'numeric', values: y }] };
  const r = analyze(ds, { goal: 'twoway', valueCol: 'y', factorA: 'pacient', factorB: 'tonometr' });
  assert.equal(r.recommendation.method, 'ANOVA - dvoufaktorová (bez interakce)');
  assert.equal(r.postHoc.length, 1);
  assert.match(r.postHoc[0].title, /tonometr/);
  assert.ok(r.notes.some(n => /„pacient“ se považuje za blok/.test(n)));
});
