import test from 'node:test';
import assert from 'node:assert/strict';
import { assessMethods, autoMethod, methodIds } from '../src/methods.js';
import { analyze, suggestMethods } from '../src/wizard.js';

const close = (x, y, tol = 1e-5) => assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
const N3 = [[9.35, 9.83, 11.66, 10.66, 8.36, 9.99, 9.38, 10.15, 8.39, 10.24, 10.24, 11.58], [11.82, 12.01, 10.01, 13.75, 9.58, 12.6, 11.17, 10.62, 10.84, 10.83, 11.88, 11.39], [14.48, 11.17, 13.0, 12.11, 13.78, 10.88, 12.66, 13.21, 11.52, 13.99, 13.18, 14.01]];
const U3 = [[9.8, 9.95, 10.5, 10.2, 9.51, 10.0, 9.81, 10.04, 9.52, 10.07, 10.07, 10.47], [11.97, 12.27, 9.26, 14.88, 8.63, 13.15, 11.01, 10.18, 10.52, 10.49, 12.07, 11.33], [17.45, 7.51, 12.99, 10.32, 15.33, 6.65, 11.97, 13.63, 8.55, 15.96, 13.54, 16.02]];
const K3 = [[2.25, 3.45, 2.22, 0.51, 3.72, 2.46, 1.02, 2.78, 2.29, 2.15, 1.69, 2.7], [2.09, 3.5, 2.63, 6.95, 4.2, 3.12, 2.01, 3.22, 4.09, 3.16, 13.0, 10.03], [0.87, 1.82, 8.52, 6.82, 12.09, 12.13, 67.09, 3.67, 7.1, 62.71, 17.85, 18.12]];
const T2 = [[10.19, 9.48, 9.59, 7.56, 11.8, 11.14, 9.67, 10.77, 10.28, 9.45, 10.98, 9.69], [11.17, 10.71, 11.95, 11.4, 12.05, 10.89, 11.63, 10.61, 12.34, 11.69, 11.83, 11.91]];
const T5 = [[7.1, 9.8, 6.4, 8.9, 10.5], [9.2, 11.6, 8.1, 12.4, 10.0]];
const RANO = [1.02, 0.86, 1.04, 1.11, 0.73, 0.76, 0.98, 0.87, 0.98, 0.85];
const VECER = [1.04, 0.85, 1.16, 1.12, 0.75, 0.84, 1.05, 0.99, 1.03, 0.93];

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

test('methods: doporucena metoda odpovida pravidlum', () => {
  assert.equal(autoMethod('two', { small: true, normal: null }), 'perm2');
  assert.equal(autoMethod('two', { small: false, normal: true }), 'welch');
  assert.equal(autoMethod('two', { small: false, normal: false }), 'mannwhitney');
  assert.equal(autoMethod('paired', { small: true, normal: null }), 'permpaired');
  assert.equal(autoMethod('paired', { small: false, normal: false }), 'permpaired');
  assert.equal(autoMethod('paired', { small: false, normal: true }), 'pairedt');
  assert.equal(autoMethod('multi', { small: true, normal: null }), 'permF');
  assert.equal(autoMethod('multi', { small: false, normal: true, levP: 0.5, alpha: 0.05 }), 'anova');
  assert.equal(autoMethod('multi', { small: false, normal: true, levP: 0.01, alpha: 0.05 }), 'welchanova');
  assert.equal(autoMethod('multi', { small: false, normal: false, levP: 0.5, alpha: 0.05 }), 'kruskal');
  assert.equal(autoMethod('one', { small: true, normal: null }), 'perm1');
  assert.equal(autoMethod('one', { small: false, normal: false }), 'perm1');
  assert.equal(autoMethod('one', { small: false, normal: true }), 't1');
  assert.equal(autoMethod('repeated', { small: true, normal: null }), 'permRM');
  assert.equal(autoMethod('repeated', { small: false, normal: false }), 'friedman');
  assert.equal(autoMethod('repeated', { small: false, normal: true }), 'rmanova');
  assert.equal(autoMethod('twoway', { replicated: true }), 'anova2');
  assert.equal(autoMethod('twoway', { replicated: false }), 'anova2add');
  assert.equal(autoMethod('describe', {}), null);
});

test('methods: prave jedna doporucena, ostatni suitable nebo caution', () => {
  for (const goal of ['one', 'two', 'paired', 'multi', 'repeated', 'twoway']) {
    const a = assessMethods(goal, { small: false, normal: true, levP: 0.5, alpha: 0.05, replicated: true });
    assert.equal(a.options.filter(o => o.recommended).length, 1);
    assert.equal(a.options.length, methodIds(goal).length);
    a.options.forEach(o => assert.ok(['recommended', 'suitable', 'caution'].includes(o.status)));
  }
  assert.deepEqual(assessMethods('describe', {}), { auto: null, options: [] });
});

test('suggestMethods: tri normalni skupiny se shodnymi rozptyly -> ANOVA', () => {
  const s = suggestMethods(dsOf(N3), multi);
  assert.equal(s.auto, 'anova');
  assert.equal(s.options.length, 5);
  assert.equal(byId(s, 'anova').status, 'recommended');
  assert.equal(byId(s, 'kruskal').status, 'suitable');
  assert.equal(byId(s, 'permF').status, 'suitable');
  assert.equal(byId(s, 'welchanova').status, 'suitable');
});

test('suggestMethods: nestejne rozptyly -> Welchova ANOVA, ANOVA s vyhradou', () => {
  const s = suggestMethods(dsOf(U3), multi);
  assert.equal(s.auto, 'welchanova');
  assert.equal(byId(s, 'anova').status, 'caution');
  assert.ok(byId(s, 'anova').note.includes('Levenův'));
});

test('suggestMethods: sikma data -> Kruskal-Wallis, parametricke s vyhradou', () => {
  const s = suggestMethods(dsOf(K3), multi);
  assert.equal(s.auto, 'kruskal');
  for (const id of ['anova', 'welchanova']) {
    assert.equal(byId(s, id).status, 'caution');
    assert.ok(byId(s, id).note.includes('normalitu zamítl'));
  }
  assert.equal(byId(s, 'permF').status, 'suitable');
});

test('suggestMethods: dve skupiny, n = 12 -> Welch; n = 5 -> permutacni test', () => {
  const big = suggestMethods(dsOf(T2), two);
  assert.equal(big.auto, 'welch');
  assert.equal(byId(big, 'mannwhitney').status, 'suitable');
  assert.equal(byId(big, 'perm2').status, 'suitable');
  const small = suggestMethods(dsOf(T5), two);
  assert.equal(small.auto, 'perm2');
  assert.equal(byId(small, 'welch').status, 'caution');
  assert.ok(byId(small, 'welch').note.includes('n < 10'));
  assert.equal(byId(small, 'mannwhitney').status, 'caution');
});

test('suggestMethods: parove srovnani (priklad oka, n = 10 / n = 6)', () => {
  const big = suggestMethods(pairedDs(RANO, VECER), paired);
  assert.equal(big.auto, 'pairedt');
  assert.equal(byId(big, 'permpaired').status, 'suitable');
  const small = suggestMethods(pairedDs(RANO.slice(0, 6), VECER.slice(0, 6)), paired);
  assert.equal(small.auto, 'permpaired');
  assert.equal(byId(small, 'pairedt').status, 'caution');
});

test('suggestMethods: popis dat a chyby vstupu', () => {
  assert.deepEqual(suggestMethods(dsOf(N3), { goal: 'describe' }), { auto: null, options: [] });
  assert.throws(() => suggestMethods(dsOf(N3), two), /právě 2 různé hodnoty/);
  assert.throws(() => suggestMethods(dsOf(T2), multi), /alespoň 3 různé hodnoty/);
});

test('analyze bez volby metody: stejne doporuceni, methodChoice.byUser = false', () => {
  const r = analyze(dsOf(T2), two);
  assert.equal(r.recommendation.method, 'Welchův t-test');
  assert.equal(r.methodChoice.byUser, false);
  close(r.result.p, 0.0007304713474743338);
});

test('analyze: uzivatel zvoli Mann-Whitneyuv test misto doporuceneho Welche', () => {
  const r = analyze(dsOf(T2), { ...two, method: 'mannwhitney' });
  assert.equal(r.result.method, 'Mann-Whitneyův test (asymptotický)');
  close(r.result.p, 0.0011061781840807242);
  assert.equal(r.result.statistic.U, 15.0);
  assert.equal(r.methodChoice.byUser, true);
  assert.equal(r.methodChoice.recommended, 'Welchův t-test');
  assert.ok(r.recommendation.reason.includes('zvolil uživatel') && r.recommendation.reason.includes('Welchův t-test'));
  assert.ok(!r.warnings.some(w => w.startsWith('Zvolená metoda')));
});

test('analyze: ANOVA na sikmych datech vypise upozorneni a post-hoc', () => {
  const r = analyze(dsOf(K3), { ...multi, method: 'anova' });
  assert.equal(r.result.method, 'Jednofaktorová ANOVA');
  close(r.result.p, 0.011785355633076072);
  assert.ok(r.warnings.some(w => w.startsWith('Zvolená metoda:') && w.includes('normalitu')));
  assert.ok(r.postHoc && ['Tukey HSD', 'Games-Howell'].includes(r.postHoc.method));
});

test('analyze: Kruskal-Wallis na normalnich datech -> Dunnuv post-hoc', () => {
  const r = analyze(dsOf(N3), { ...multi, method: 'kruskal' });
  assert.equal(r.result.method, 'Kruskal-Wallisův test (χ² aproximace)');
  close(r.result.p, 6.563374612968005e-05, 1e-6);
  assert.equal(r.postHoc.method, 'Dunnův test (Holmova korekce)');
});

test('analyze: Welchova ANOVA zvolena uzivatelem, bez upozorneni', () => {
  const r = analyze(dsOf(N3), { ...multi, method: 'welchanova' });
  assert.equal(r.result.method, 'Welchova ANOVA');
  assert.equal(r.methodChoice.byUser, true);
  assert.equal(r.methodChoice.recommended, 'ANOVA - klasická (Fisher)');
  assert.ok(!r.warnings.some(w => w.startsWith('Zvolená metoda')));
});

test('analyze: parovy t-test na prikladu oka (t = -3,89; p = 0,0037)', () => {
  const r = analyze(pairedDs(RANO, VECER), paired);
  assert.equal(r.recommendation.method, 'Párový t-test');
  close(r.result.statistic.t, -3.8912248587414697, 1e-4);
  close(r.result.p, 0.0036681043492967076);
  assert.equal(r.methodChoice.byUser, false);
});

test('analyze: neplatna metoda nebo metoda z jineho cile vyvola chybu', () => {
  assert.throws(() => analyze(dsOf(N3), { ...multi, method: 'xyz' }), /není pro zvolený cíl/);
  assert.throws(() => analyze(dsOf(N3), { ...multi, method: 'welch' }), /není pro zvolený cíl/);
  assert.throws(() => analyze(pairedDs(RANO, VECER), { ...paired, method: 'anova' }), /není pro zvolený cíl/);
});
