import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, suggestMethods } from '../src/wizard.js';

const close = (x, y, tol = 1e-6) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} != ${y}`);
const mk = cols => ({ columns: Object.entries(cols).map(([name, values]) => ({ name, type: typeof values[0] === 'number' ? 'numeric' : 'categorical', values })) });
const wide = M => { const c = {}; M[0].forEach((_, j) => { c['t' + (j + 1)] = M.map(r => r[j]); }); return mk(c); };
const colsOf = M => M[0].map((_, j) => 't' + (j + 1));
const byId = (s, id) => s.options.find(o => o.id === id);
const KOR = [-0.25, -1.75, -1.5, -5.75, 2.75, 1.5, -1.5, 0.75, -0.25, -1.75, 1.25, -1.25, -1.5, -2.25, 0.25, -1.0, 0.25, -2.0, -0.5, -2.5, 1.0, -0.25, 0, 0, -2.75, 0.75, 3.25, -4.0, -4.25, -3.75];
const RM = [[10.05, 9.94, 10.89, 11.55], [9.63, 10.47, 10.25, 10.85], [8.8, 10.01, 9.99, 11.06], [9.19, 9.42, 8.75, 10.04], [9.52, 10.0, 9.68, 10.51], [8.52, 9.0, 10.44, 9.8], [10.04, 10.9, 10.67, 11.2], [11.4, 11.77, 11.63, 12.58], [10.19, 9.13, 10.84, 10.77], [9.06, 10.78, 10.66, 9.98], [10.53, 11.18, 11.3, 12.03], [10.32, 11.09, 11.98, 11.22]];
const RS = [[5.1, 6.0, 7.2], [4.8, 5.9, 6.1], [6.2, 6.1, 8.0], [5.5, 6.8, 7.4], [4.9, 6.3, 6.9]];
const A1 = ["mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "mladi", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari", "stari"], B1 = ["den", "den", "den", "den", "den", "soumrak", "soumrak", "soumrak", "soumrak", "soumrak", "noc", "noc", "noc", "noc", "noc", "den", "den", "den", "den", "den", "soumrak", "soumrak", "soumrak", "soumrak", "soumrak", "noc", "noc", "noc", "noc", "noc"], Y1 = [4.51, 4.98, 4.93, 4.32, 4.4, 4.82, 5.2, 4.98, 5.26, 4.35, 6.25, 5.67, 5.94, 5.65, 5.57, 3.86, 3.99, 3.63, 3.65, 3.94, 3.9, 3.67, 4.34, 3.97, 3.53, 5.22, 5.34, 5.08, 4.98, 5.51];
const A2 = ["a1", "a1", "a1", "a1", "a1", "a1", "a1", "a1", "a1", "a1", "a2", "a2", "a2", "a2", "a2", "a2", "a2", "a2", "a3", "a3", "a3", "a3", "a3", "a3", "a3"], B2 = ["x", "x", "x", "x", "y", "y", "y", "y", "y", "y", "x", "x", "x", "y", "y", "y", "y", "y", "x", "x", "x", "x", "x", "y", "y"], Y2 = [10.72, 9.81, 9.41, 10.31, 11.57, 10.76, 11.44, 11.83, 10.83, 10.35, 11.28, 11.2, 11.88, 10.97, 11.47, 11.33, 10.61, 12.1, 13.42, 12.41, 14.11, 13.66, 13.5, 14.32, 14.76];
const UA = ["mladi", "mladi", "mladi", "stari", "stari", "stari"], UB = ["den", "soumrak", "noc", "den", "soumrak", "noc"], UY = [4.51, 4.82, 6.25, 3.86, 3.9, 5.22];
const one = { goal: 'one', valueCol: 'x', mu0: '0' };
const twoway = { goal: 'twoway', valueCol: 'y', factorA: 'a', factorB: 'b' };

test('jednovyberovy: nabidka a vysledky odpovidaji SciPy', () => {
  const ds = mk({ x: KOR });
  const s = suggestMethods(ds, one);
  assert.equal(s.auto, 't1');
  assert.equal(byId(s, 'perm1').status, 'suitable');
  assert.equal(byId(s, 'wilcoxon1').status, 'suitable');
  const t = analyze(ds, one);
  assert.equal(t.result.method, 'Jednovýběrový t-test');
  close(t.result.statistic.t, -2.4250931054287204); close(t.result.p, 0.02176199461616423);
  const w = analyze(ds, { ...one, method: 'wilcoxon1' });
  assert.equal(w.result.method, 'Jednovýběrový Wilcoxonův test (asymptotický)');
  assert.equal(w.result.statistic.T, 103); assert.equal(w.result.statistic.n, 28);
  close(w.result.p, 0.023309036186480343, 1e-5);
  const p = analyze(ds, { ...one, method: 'perm1' });
  assert.equal(p.result.exact, false);
  assert.ok(Math.abs(p.result.p - 0.0218) < 0.006);
});

test('jednovyberovy: desetinna carka v referencni hodnote, chybejici mu0, male n', () => {
  const ds = mk({ x: KOR });
  close(analyze(ds, { ...one, mu0: '-1,0' }).result.p, 0.7894877560432283);
  assert.throws(() => analyze(ds, { ...one, mu0: '' }), /referenční hodnotu/);
  assert.throws(() => suggestMethods(ds, { ...one, mu0: 'abc' }), /referenční hodnotu/);
  const small = suggestMethods(mk({ x: [5.1, 4.8, 5.6, 5.0, 5.3, 4.9] }), { ...one, mu0: '5' });
  assert.equal(small.auto, 'perm1');
  assert.equal(byId(small, 't1').status, 'caution');
});

test('opakovana mereni: RM-ANOVA s korekci GG odpovida statsmodels', () => {
  const ds = wide(RM), d = { goal: 'repeated', cols: colsOf(RM) };
  const s = suggestMethods(ds, d);
  assert.equal(s.auto, 'rmanova');
  assert.equal(byId(s, 'friedman').status, 'suitable');
  const r = analyze(ds, d);
  assert.equal(r.result.method, 'ANOVA pro opakovaná měření (Greenhouse-Geisser)');
  close(r.result.statistic.F, 13.689400580163463, 1e-7); close(r.result.statistic.epsilon, 0.84534098453613, 1e-7);
  close(r.result.p, 2.4901947313777736e-05, 1e-5); close(r.result.reference.p, 5.741466102377615e-06, 1e-5);
  assert.equal(r.postHoc.method, 'Párové t-testy (Holmova korekce)');
  assert.equal(r.postHoc.rows.length, 6);
  assert.ok(r.checks.some(c => c.name.startsWith('Sféricita')));
});

test('opakovana mereni: male n -> permutacni test, Friedman s vyhradou', () => {
  const ds = wide(RS), d = { goal: 'repeated', cols: colsOf(RS) };
  const s = suggestMethods(ds, d);
  assert.equal(s.auto, 'permRM');
  assert.equal(byId(s, 'friedman').status, 'caution');
  assert.equal(byId(s, 'rmanova').status, 'caution');
  const r = analyze(ds, d);
  assert.equal(r.result.exact, true); assert.equal(r.result.permutations, 7776);
  close(r.result.p, 0.0015432098765432098, 1e-12);
  assert.equal(r.postHoc.method, 'Párové permutační testy (Holmova korekce)');
  const f = analyze(ds, { ...d, method: 'friedman' });
  assert.equal(f.result.method, 'Friedmanův test (χ² aproximace)');
  close(f.result.statistic.chi2, 8.400000000000006, 1e-9); close(f.result.p, 0.01499557682047766, 1e-6);
  assert.equal(f.methodChoice.byUser, true);
  assert.equal(f.postHoc.method, 'Párové Wilcoxonovy testy (Holmova korekce)');
});

test('opakovana mereni: chyby vstupu', () => {
  const ds = wide(RM);
  assert.throws(() => analyze(ds, { goal: 'repeated', cols: ['t1', 't2'] }), /alespoň 3 sloupce/);
  assert.throws(() => analyze(ds, { goal: 'repeated', cols: ['t1', 't1', 't2'] }), /jen jednou/);
  assert.throws(() => analyze(ds, { goal: 'repeated', cols: ['t1', 't2', 'zzz'] }), /neexistuje/);
  assert.throws(() => analyze(ds, { goal: 'repeated', cols: ['t1', 't2', 't3'], method: 'anova2' }), /není pro zvolený cíl/);
});

test('opakovana mereni: osoby s chybejici hodnotou se vynechaji', () => {
  const M = RM.map(r => r.slice());
  M[0][1] = NaN; M[1][2] = NaN;
  const ds = wide(M);
  const r = analyze(ds, { goal: 'repeated', cols: colsOf(M) });
  assert.equal(r.result.n, 10);
});

test('dvoufaktorova ANOVA: vyvazeny navrh odpovida statsmodels (typ III)', () => {
  const ds = mk({ y: Y1, a: A1, b: B1 });
  const s = suggestMethods(ds, twoway);
  assert.equal(s.auto, 'anova2');
  assert.equal(byId(s, 'anova2add').status, 'caution');
  const r = analyze(ds, twoway);
  assert.equal(r.result.method, 'ANOVA - dvoufaktorová (s interakcí)');
  const tbl = r.tables[0].rows;
  close(tbl[0][1], 4.97761333333334, 1e-7); close(tbl[0][4], 63.09428541248556, 1e-6);
  close(tbl[1][1], 9.916406666666694, 1e-7); close(tbl[1][4], 62.84825182211911, 1e-6);
  close(tbl[2][4], 1.6042674553712877, 1e-6); assert.equal(tbl[2][5].startsWith('0,2'), true);
  close(tbl[3][1], 1.8934, 1e-7);
  assert.ok(r.summary.includes('a × b – statisticky nevýznamný'));
  assert.equal(r.significant, true);
  assert.equal(r.tables[1].rows.length, 6);
  assert.equal(r.warnings.some(w => w.includes('nemají stejný počet')), false);
});

test('dvoufaktorova ANOVA: nevyvazeny navrh -> upozorneni a shoda se statsmodels', () => {
  const r = analyze(mk({ y: Y2, a: A2, b: B2 }), twoway);
  assert.ok(r.warnings.some(w => w.includes('nemají stejný počet')));
  const tbl = r.tables[0].rows;
  close(tbl[0][4], 69.27782080857929, 1e-6); close(tbl[1][4], 8.202570738446292, 1e-6); close(tbl[2][4], 3.2041829581831536, 1e-6);
});

test('dvoufaktorova ANOVA: bez opakovani lze jen model bez interakce', () => {
  const ds = mk({ y: UY, a: UA, b: UB });
  const s = suggestMethods(ds, twoway);
  assert.equal(s.auto, 'anova2add');
  assert.equal(byId(s, 'anova2').status, 'caution');
  const r = analyze(ds, twoway);
  assert.equal(r.result.method, 'ANOVA - dvoufaktorová (bez interakce)');
  close(r.tables[0].rows[0][4], 58.93635571054934, 1e-6); close(r.tables[0].rows[1][4], 75.39232781168229, 1e-6);
  assert.throws(() => analyze(ds, { ...twoway, method: 'anova2' }), /Interakci nelze odhadnout/);
});

test('dvoufaktorova ANOVA: chybejici kombinace a duplicitni sloupce', () => {
  const keep = A1.map((a, i) => !(a === A1[0] && B1[i] === B1[0]));
  const ds = mk({ y: Y1.filter((_, i) => keep[i]), a: A1.filter((_, i) => keep[i]), b: B1.filter((_, i) => keep[i]) });
  assert.throws(() => analyze(ds, twoway), /Chybí měření pro kombinaci/);
  assert.throws(() => analyze(mk({ y: Y1, a: A1, b: B1 }), { ...twoway, factorB: 'a' }), /tři různé sloupce/);
  assert.throws(() => suggestMethods(mk({ y: Y1, a: A1, b: B1 }), { ...twoway, method: 'x', factorA: 'q' }), /neexistuje/);
});

test('prejmenovane ANOVA metody v nabidce', () => {
  const ds = mk({ y: Y1, g: A1.map((a, i) => a + B1[i]) });
  const s = suggestMethods(ds, { goal: 'multi', valueCol: 'y', groupCol: 'g' });
  assert.deepEqual(s.options.map(o => o.label).slice(0, 4), ['ANOVA - permutační F-test', 'ANOVA - klasická (Fisher)', 'ANOVA - Welch', 'ANOVA - Brown-Forsythe']);
});
