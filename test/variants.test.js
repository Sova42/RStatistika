import test from 'node:test';
import assert from 'node:assert/strict';
import { studentT, brownForsytheAnova, wilcoxonSignedRank } from '../src/stats/variants.js';
import { assessMethods } from '../src/methods.js';
import { analyze, suggestMethods } from '../src/wizard.js';

const close = (x, y, tol = 1e-5) => assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
const N3 = [[9.35, 9.83, 11.66, 10.66, 8.36, 9.99, 9.38, 10.15, 8.39, 10.24, 10.24, 11.58], [11.82, 12.01, 10.01, 13.75, 9.58, 12.6, 11.17, 10.62, 10.84, 10.83, 11.88, 11.39], [14.48, 11.17, 13.0, 12.11, 13.78, 10.88, 12.66, 13.21, 11.52, 13.99, 13.18, 14.01]];
const U3 = [[9.8, 9.95, 10.5, 10.2, 9.51, 10.0, 9.81, 10.04, 9.52, 10.07, 10.07, 10.47], [11.97, 12.27, 9.26, 14.88, 8.63, 13.15, 11.01, 10.18, 10.52, 10.49, 12.07, 11.33], [17.45, 7.51, 12.99, 10.32, 15.33, 6.65, 11.97, 13.63, 8.55, 15.96, 13.54, 16.02]];
const K3 = [[2.25, 3.45, 2.22, 0.51, 3.72, 2.46, 1.02, 2.78, 2.29, 2.15, 1.69, 2.7], [2.09, 3.5, 2.63, 6.95, 4.2, 3.12, 2.01, 3.22, 4.09, 3.16, 13.0, 10.03], [0.87, 1.82, 8.52, 6.82, 12.09, 12.13, 67.09, 3.67, 7.1, 62.71, 17.85, 18.12]];
const T2 = [[10.19, 9.48, 9.59, 7.56, 11.8, 11.14, 9.67, 10.77, 10.28, 9.45, 10.98, 9.69], [11.17, 10.71, 11.95, 11.4, 12.05, 10.89, 11.63, 10.61, 12.34, 11.69, 11.83, 11.91]];
const T2U = [[10.06, 9.84, 9.88, 9.27, 10.54, 10.34, 9.9, 10.23, 10.08, 9.83, 10.29, 9.91], [10.01, 8.62, 12.36, 10.7, 12.64, 9.18, 11.38, 8.32, 13.52, 11.56, 11.99, 12.23]];
const T5 = [[7.1, 9.8, 6.4, 8.9, 10.5], [9.2, 11.6, 8.1, 12.4, 10.0]];
const G = [[4.1, 5.2, 6.3, 5.5, 4.8], [7.2, 8.1, 6.9, 9.4, 7.7, 8.8, 6.5], [5.0, 12.3, 9.9, 4.4]];
const RANO = [1.02, 0.86, 1.04, 1.11, 0.73, 0.76, 0.98, 0.87, 0.98, 0.85];
const VECER = [1.04, 0.85, 1.16, 1.12, 0.75, 0.84, 1.05, 0.99, 1.03, 0.93];
const SA = [2.4, 3.1, 1.2, 5.0, 2.6, 4.4, 3.9];
const SB = [0.9, 3.4, 2.0, 2.1, 1.9, 1.4, 3.5];

function dsOf(groups) {
  const g = [], x = [];
  groups.forEach((v, i) => v.forEach(val => { g.push('S' + (i + 1)); x.push(val); }));
  return { columns: [{ name: 'g', type: 'categorical', values: g }, { name: 'x', type: 'numeric', values: x }] };
}
const pairedDs = (a, b) => ({ columns: [{ name: 'rano', type: 'numeric', values: a }, { name: 'vecer', type: 'numeric', values: b }] });
const multi = { goal: 'multi', valueCol: 'x', groupCol: 'g' };
const two = { goal: 'two', valueCol: 'x', groupCol: 'g' };
const paired = { goal: 'paired', valueCol: 'rano', col2: 'vecer' };
const byId = (s, id) => s.options.find(o => o.id === id);

test('studentT odpovida SciPy (ttest_ind, equal_var=True)', () => {
  const r = studentT(T2[0], T2[1]);
  close(r.t, -4.140873535251902, 1e-6);
  assert.equal(r.df, 22);
  close(r.p, 0.0004277116987704958);
});

test('brownForsytheAnova: F a df2 jako statsmodels, df1 = k - 1, p ze SciPy (f.sf)', () => {
  const cases = [[N3, [19.24270056727955, 2.0, 32.63514266651321, 3.017239153253295e-06]], [U3, [3.587607601434137, 2.0, 16.0155341464161, 0.05158986930616426]], [K3, [5.095947642689584, 2.0, 11.547748025095062, 0.02591782659941232]], [G, [2.010911142512566, 2.0, 3.6013743255520763, 0.25916256546375654]]];
  for (const [data, [F, df1, df2, p]] of cases) {
    const r = brownForsytheAnova(data);
    close(r.F, F, 1e-6); close(r.df1, df1, 1e-9); close(r.df2, df2, 1e-5); close(r.p, p, 1e-5);
  }
});

test('wilcoxonSignedRank: presny test bez shod odpovida SciPy', () => {
  const d = SA.map((v, i) => v - SB[i]);
  const r = wilcoxonSignedRank(d);
  assert.equal(r.exact, true);
  assert.equal(r.n, 7);
  assert.equal(r.T, 5.0);
  close(r.p, 0.15625, 1e-12);
});

test('wilcoxonSignedRank: nuly se vynechavaji (exact, n = 7)', () => {
  const r = wilcoxonSignedRank([0, 0.5, -0.2, 1.3, 0.9, 2.1, 0.7, 1.1]);
  assert.equal(r.n, 7);
  assert.equal(r.T, 1.0);
  close(r.p, 0.03125, 1e-12);
});

test('wilcoxonSignedRank: shody -> asymptoticka varianta shodna se SciPy', () => {
  const d = RANO.map((v, i) => v - VECER[i]);
  const r = wilcoxonSignedRank(d);
  assert.equal(r.exact, false);
  close(r.p, 0.009252445603533556, 1e-5);
  assert.equal(r.T, 1.5);
});

test('wilcoxonSignedRank: prazdna nebo nulova data', () => {
  assert.equal(wilcoxonSignedRank([0, 0, 0]).p, 1);
  assert.equal(wilcoxonSignedRank([]).n, 0);
});

test('nabidka: Brown-Forsytheova ANOVA podle vzorku', () => {
  assert.equal(byId(suggestMethods(dsOf(N3), multi), 'bfanova').status, 'suitable');
  assert.equal(byId(suggestMethods(dsOf(U3), multi), 'bfanova').status, 'suitable');
  const k = suggestMethods(dsOf(K3), multi);
  assert.equal(byId(k, 'bfanova').status, 'caution');
  assert.ok(byId(k, 'bfanova').note.includes('normalitu zamítl'));
  assert.equal(suggestMethods(dsOf(N3), multi).options.length, 5);
});

test('nabidka: Studentuv t-test jen pri shodnych rozptylech a n >= 10', () => {
  assert.equal(byId(suggestMethods(dsOf(T2), two), 'student').status, 'suitable');
  const u = suggestMethods(dsOf(T2U), two);
  assert.equal(u.auto, 'welch');
  assert.equal(byId(u, 'student').status, 'caution');
  assert.ok(byId(u, 'student').note.includes('Levenův'));
  const s = suggestMethods(dsOf(T5), two);
  assert.equal(byId(s, 'student').status, 'caution');
  assert.ok(byId(s, 'student').note.includes('n < 10'));
});

test('nabidka: Wilcoxonuv test, upozorneni pri mene nez 6 nenulovych rozdilech', () => {
  assert.equal(byId(suggestMethods(pairedDs(RANO, VECER), paired), 'wilcoxon').status, 'suitable');
  assert.equal(byId(suggestMethods(pairedDs(RANO.slice(0, 6), VECER.slice(0, 6)), paired), 'wilcoxon').status, 'suitable');
  const f = suggestMethods(pairedDs(RANO.slice(0, 5), VECER.slice(0, 5)), paired);
  assert.equal(byId(f, 'wilcoxon').status, 'caution');
  assert.ok(byId(f, 'wilcoxon').note.includes('6 nenulových'));
  const a = assessMethods('paired', { small: false, normal: true, alpha: 0.05 });
  assert.equal(a.options.find(o => o.id === 'wilcoxon').status, 'suitable');
});

test('analyze: Studentuv t-test zvoleny uzivatelem + kontrola rozptylu', () => {
  const r = analyze(dsOf(T2), { ...two, method: 'student' });
  assert.equal(r.result.method, 'Studentův t-test (shodné rozptyly)');
  close(r.result.statistic.t, -4.140873535251902, 1e-6);
  close(r.result.p, 0.0004277116987704958);
  assert.equal(r.methodChoice.byUser, true);
  assert.ok(r.checks.some(c => c.name.startsWith('Shoda rozptylů')));
});

test('analyze: Brown-Forsytheova ANOVA -> Games-Howell post-hoc', () => {
  const r = analyze(dsOf(N3), { ...multi, method: 'bfanova' });
  assert.equal(r.result.method, 'Brown-Forsytheova ANOVA');
  close(r.result.statistic.F, 19.24270056727955, 1e-6);
  close(r.result.p, 3.017239153253295e-06);
  assert.equal(r.postHoc.method, 'Games-Howell');
  const k = analyze(dsOf(K3), { ...multi, method: 'bfanova' });
  close(k.result.p, 0.02591782659941232);
  assert.ok(k.warnings.some(w => w.startsWith('Zvolená metoda:')));
});

test('analyze: Wilcoxonuv test (asymptoticky i presny) ve wizardu', () => {
  const a = analyze(pairedDs(RANO, VECER), { ...paired, method: 'wilcoxon' });
  assert.equal(a.result.method, 'Wilcoxonův párový test znaménkových pořadí (asymptotický)');
  close(a.result.p, 0.009252445603533556, 1e-5);
  assert.equal(a.methodChoice.byUser, true);
  assert.equal(a.methodChoice.recommended, 'Párový t-test');
  const e = analyze(pairedDs(SA, SB), { ...paired, method: 'wilcoxon' });
  assert.equal(e.result.method, 'Wilcoxonův párový test znaménkových pořadí (přesný)');
  assert.equal(e.result.exact, true);
  assert.equal(e.result.permutations, 128);
  close(e.result.p, 0.15625, 1e-12);
});
