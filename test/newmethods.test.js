import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCSV, toDataset } from '../src/csv.js';
import { analyze, suggestMethods } from '../src/wizard.js';
import { renderReportBody } from '../src/protocol.js';
import { contingency, chi2Independence, fisherExact, expectedCounts } from '../src/stats/categorical.js';
import { bootstrapMean, bootstrapDiff } from '../src/stats/resampling.js';
import { jzsBayesFactor, bayesOneSample, bayesTwoSample, interpretBF } from '../src/stats/bayes.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const load = f => toDataset(parseCSV(readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8')));

// Data "sleep" (Student 1908), referenční Bayesův faktor z dokumentace R BayesFactor: ttestBF(rozdíly) = 17.25888.
const S1 = [0.7, -1.6, -0.2, -1.2, -0.1, 3.4, 3.7, 0.8, 0.0, 2.0];
const S2 = [1.9, 0.8, 1.1, 0.1, -0.1, 4.4, 5.5, 1.6, 4.6, 3.4];

test('Fisherův exaktní test odpovídá scipy.stats.fisher_exact', () => {
  const cases = [
    [[[7, 1], [2, 9]], 0.005477494641581329, 31.5, 0.9998809240295309, 0.004882114789235533],
    [[[3, 1], [1, 3]], 0.48571428571428565, 9, 0.9857142857142858, 0.24285714285714283],
    [[[12, 5], [6, 9]], 0.1526691662657636, 3.6, 0.9827356695166848, 0.08295928436460889],
  ];
  for (const [t, p, or, less, greater] of cases) {
    const r = fisherExact(t);
    close(r.p, p, 1e-10); close(r.oddsRatio, or, 1e-12); close(r.pLess, less, 1e-10); close(r.pGreater, greater, 1e-10);
  }
  close(fisherExact([[10, 0], [0, 10]]).p, 1.082508822446903e-05, 1e-14);
  assert.equal(fisherExact([[10, 0], [0, 10]]).oddsRatio, Infinity);
  assert.throws(() => fisherExact([[1, 2, 3], [4, 5, 6]]), /2 × 2/);
});

test('χ² test nezávislosti odpovídá scipy.stats.chi2_contingency a Cramérovo V scipy association', () => {
  const a = chi2Independence([[12, 5], [6, 9]]);
  close(a.chi2, 1.9142234671646436, 1e-12); close(a.p, 0.16649486285249404, 1e-10);
  assert.equal(a.df, 1); assert.equal(a.yates, true); close(a.cramerV, 0.3076976944152481, 1e-12);
  const b = chi2Independence([[20, 15, 5], [10, 18, 22]]);
  close(b.chi2, 13.363636363636363, 1e-12); close(b.p, 0.001253496814293645, 1e-12);
  assert.equal(b.df, 2); close(b.cramerV, 0.3853373177942262, 1e-12);
  close(chi2Independence([[18, 8, 4], [12, 13, 5], [5, 10, 15]]).p, 0.001391556961366799, 1e-12);
  assert.deepEqual(expectedCounts([[1, 1], [1, 1]]), [[1, 1], [1, 1]]);
});

test('contingency: tabulka ze dvou sloupců, prázdné hodnoty se vynechají', () => {
  const t = contingency(['a', 'a', 'b', '', 'b'], ['x', 'y', 'x', 'x', '']);
  assert.deepEqual(t.rows, ['a', 'b']); assert.deepEqual(t.cols, ['x', 'y']);
  assert.deepEqual(t.table, [[1, 1], [1, 0]]); assert.equal(t.n, 3);
});

test('JZS Bayesův faktor odpovídá R BayesFactor a numerické integraci (SciPy quad)', () => {
  const d = S1.map((v, i) => v - S2[i]);
  const one = bayesOneSample(d);
  close(one.t, -4.062127683382037, 1e-12);
  close(one.bf10, 17.25888, 1e-4, 'R BayesFactor');
  close(bayesTwoSample(S1, S2).bf10, 1.2659251496469086, 1e-8);
  close(jzsBayesFactor(0, 20, 19), 0.2323262943764278, 1e-9);
  close(jzsBayesFactor(3.5, 10, 38), 26.74354620713614, 1e-7);
  close(one.bf01, 1 / one.bf10, 1e-12);
  assert.throws(() => bayesOneSample([1, 1, 1]), /nulový rozptyl/);
});

test('interpretace Bayesova faktoru (Lee a Wagenmakers)', () => {
  assert.equal(interpretBF(150), 'extrémní doklad pro H1');
  assert.equal(interpretBF(5), 'středně silný doklad pro H1');
  assert.equal(interpretBF(1.5), 'slabý (anekdotický) doklad pro H1');
  assert.equal(interpretBF(0.5), 'slabý (anekdotický) doklad pro H0');
  assert.equal(interpretBF(0.2), 'středně silný doklad pro H0');
  assert.equal(interpretBF(0.001), 'extrémní doklad pro H0');
});

test('bootstrap: interval blízko scipy.stats.bootstrap (percentilový), opakovatelný a p-hodnota v (0; 1]', () => {
  const m = bootstrapMean(S1, 0);
  close(m.estimate, 0.75, 1e-12);
  close(m.lo, -0.26, 0.1, 'scipy lo'); close(m.hi, 1.84, 0.1, 'scipy hi');
  assert.deepEqual(bootstrapMean(S1, 0), m);
  assert.ok(m.p > 0 && m.p <= 1 && m.lo < m.estimate && m.estimate < m.hi);
  const d = bootstrapDiff(S1, S2);
  close(d.estimate, -1.58, 1e-12);
  close(d.lo, -3.15, 0.15, 'scipy lo'); close(d.hi, 0.0, 0.15, 'scipy hi');
  const far = bootstrapMean([10, 11, 12, 10, 11, 12, 10, 11], 0);
  close(far.p, 1 / (far.B + 1), 1e-15, 'nejmenší možná p');
  assert.throws(() => bootstrapMean([1]), /alespoň 2/);
});

test('wizard: kontingenční tabulka 2 × 2 s malými očekávanými četnostmi -> Fisher', () => {
  const ds = load('suche-oko-cocky-bryle.csv');
  const design = { goal: 'cat', factorA: 'korekce', factorB: 'suche_oko' };
  const s = suggestMethods(ds, design);
  assert.equal(s.auto, 'fisher');
  assert.equal(s.options.find(o => o.id === 'chi2').status, 'caution');
  const r = analyze(ds, design);
  assert.equal(r.groups.length, 0);
  assert.equal(r.tables.length, 3);
  assert.equal(r.tables[0].rows.at(-1).at(-1), 19);
  close(r.result.p, fisherExact([[1, 7], [9, 2]]).p, 1e-12);
  assert.equal(r.significant, true);
  const html = renderReportBody(r);
  assert.doesNotMatch(html, /Data a popis skupin/);
  assert.match(html, /Pozorované četnosti/);
});

test('wizard: tabulka 3 × 3 -> χ², Fisher s výhradou a při volbě chyba', () => {
  const ds = load('barva-svetla-hodnoceni.csv');
  const design = { goal: 'cat', factorA: 'teplota_chromaticnosti', factorB: 'hodnoceni' };
  const s = suggestMethods(ds, design);
  assert.equal(s.auto, 'chi2');
  assert.match(s.options.find(o => o.id === 'fisher').note, /2 × 2/);
  const r = analyze(ds, design);
  close(r.result.p, 0.001391556961366799, 1e-12);
  assert.equal(r.result.statistic.df, 4);
  assert.throws(() => analyze(ds, { ...design, method: 'fisher' }), /2 × 2/);
  assert.throws(() => analyze(ds, { ...design, factorB: 'teplota_chromaticnosti' }), /různé sloupce/);
  assert.throws(() => analyze(ds, { ...design, factorB: 'respondent' }), /20 kategorií|alespoň 2|jen jednou/);
});

test('wizard: Bayesovy t-testy a bootstrap v protokolu', () => {
  const ds = toDataset(parseCSV('skupina;y\n' + S1.map(v => `a;${v}`).join('\n') + '\n' + S2.map(v => `b;${v}`).join('\n')));
  const b2 = analyze(ds, { goal: 'two', groupCol: 'skupina', valueCol: 'y', method: 'bayes2' });
  close(b2.result.bf10, 1.2659251496469086, 1e-8);
  assert.equal(b2.significant, false);
  assert.match(b2.summary, /BF10 = 1,266: slabý/);
  assert.match(renderReportBody(b2), /Bayesův faktor: <b>BF10 = 1,266<\/b>/);
  const bt = analyze(ds, { goal: 'two', groupCol: 'skupina', valueCol: 'y', method: 'boot2' });
  assert.ok(bt.result.ci.lo < bt.result.ci.hi);
  assert.match(renderReportBody(bt), /95% interval spolehlivosti \(bootstrap, percentilový\) pro rozdíl průměrů \(a − b\)/);
  assert.match(renderReportBody(bt), /bootstrap, 10000 převzorkování/);
  const pds = toDataset(parseCSV('x;y\n' + S1.map((v, i) => `${v};${S2[i]}`).join('\n')));
  const bp = analyze(pds, { goal: 'paired', valueCol: 'x', col2: 'y', method: 'bayespaired' });
  close(bp.result.bf10, 17.25888, 1e-4);
  assert.equal(bp.significant, true);
  const small = toDataset(parseCSV('v\n1\n2\n3\n4\n6'));
  const bs = suggestMethods(small, { goal: 'one', valueCol: 'v', mu0: 0 });
  assert.match(bs.options.find(o => o.id === 'boot1').note, /n < 8/);
  assert.equal(bs.options.find(o => o.id === 'bayes1').status, 'suitable');
  const one = analyze(small, { goal: 'one', valueCol: 'v', mu0: 0, method: 'boot1' });
  assert.ok(one.warnings.some(w => /n < 8/.test(w)));
});
