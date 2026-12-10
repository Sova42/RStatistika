import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, toDataset } from '../src/csv.js';
import { dixonQ } from '../src/stats/outliers.js';
import { signFlipTest, permutationF } from '../src/stats/exact.js';
import { oneWayAnova } from '../src/stats/tests.js';
import { analyze } from '../src/wizard.js';
import { renderReportBody, renderProtocol } from '../src/protocol.js';

const close = (x, y, tol = 1e-4) => assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
const A = [7.1, 9.8, 6.4, 8.9, 10.5], B = [9.2, 11.6, 8.1, 12.4, 10.0], C = [10.8, 13.9, 9.6, 12.1, 14.3];

test('Dean-Dixon Q-test (keratometrie, MM_1.9)', () => {
  const q = dixonQ([43.10, 43.20, 43.15, 43.25, 43.18, 43.82]);
  close(q.high.q, 0.57 / 0.72, 1e-9);
  assert.equal(q.crit, 0.625);
  assert.equal(q.high.outlier, true);
  assert.equal(q.low.outlier, false);
  assert.equal(dixonQ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), null);
});

test('Parovy permutacni test (IOP, MM_1.9): p = 4/64 a 2/64', () => {
  const r = signFlipTest([2.5, 2.0, 1.5, 3.0, -0.5, 2.5]);
  assert.equal(r.permutations, 64);
  close(r.T, 11.0, 1e-9);
  close(r.pTwoSided, 4 / 64, 1e-12);
  close(r.pOneSided, 2 / 64, 1e-12);
});

test('ANOVA (NIBUT, MM_1.10): F = 4,81, p = 0,029', () => {
  const r = oneWayAnova([A, B, C]);
  close(r.F, 4.808384, 1e-4); close(r.p, 0.029265, 1e-5);
});

test('Permutacni F-test: presna p-hodnota ze 756 756 rozdeleni', () => {
  const r = permutationF([A, B, C]);
  assert.equal(r.exact, true); assert.equal(r.permutations, 756756);
  close(r.p, 0.03217418, 1e-8);
});

const dsPaired = toDataset(parseCSV('pacient;vsede;vleze\n1;14,0;16,5\n2;15,5;17,5\n3;13,0;14,5\n4;16,0;19,0\n5;15,0;14,5\n6;17,0;19,5\n'));

test('Wizard: parove srovnani, maly vzorek -> exaktni test, normalita vynechana', () => {
  const r = analyze(dsPaired, { goal: 'paired', valueCol: 'vleze', col2: 'vsede' });
  assert.match(r.recommendation.method, /permutační/);
  close(r.result.p, 4 / 64, 1e-12); close(r.result.pOneSided, 2 / 64, 1e-12);
  assert.equal(r.checks[0].status, 'skipped');
  assert.equal(r.significant, false);
});

const rows = ['skupina;hodnota'];
const g1 = [5.1, 4.9, 6.2, 5.8, 6.0, 5.5, 5.3, 5.7, 5.2, 5.9, 5.4, 6.1];
const g2 = [6.5, 7.1, 6.8, 7.4, 6.9, 7.7, 6.6, 7.0, 6.7, 7.2, 6.4, 7.3];
g1.forEach(v => rows.push('A;' + String(v).replace('.', ',')));
g2.forEach(v => rows.push('B;' + String(v).replace('.', ',')));

test('Wizard: dve skupiny, n = 12, normalni data -> Welch', () => {
  const ds = toDataset(parseCSV(rows.join('\n')));
  const r = analyze(ds, { goal: 'two', valueCol: 'hodnota', groupCol: 'skupina' });
  assert.equal(r.recommendation.method, 'Welchův t-test');
  assert.equal(r.significant, true);
  assert.equal(r.groups.length, 2);
});

test('Wizard: dve skupiny, n = 5 -> exaktni permutacni test', () => {
  const csv = 'g;x\n' + [...A.map(v => 'A;' + v), ...B.map(v => 'B;' + v)].join('\n');
  const r = analyze(toDataset(parseCSV(csv)), { goal: 'two', valueCol: 'x', groupCol: 'g' });
  assert.match(r.recommendation.method, /Exaktní permutační/);
  assert.equal(r.result.exact, true);
});

test('Wizard: tri skupiny, n = 5 -> permutacni F', () => {
  const csv = 'g;x\n' + [...A.map(v => 'A;' + v), ...B.map(v => 'B;' + v), ...C.map(v => 'C;' + v)].join('\n');
  const r = analyze(toDataset(parseCSV(csv)), { goal: 'multi', valueCol: 'x', groupCol: 'g' });
  assert.equal(r.recommendation.method, 'ANOVA - permutační F-test');
  close(r.result.p, 0.03217418, 1e-8);
  assert.ok(r.result.reference.p > 0);
});

test('Wizard: chybne zadani', () => {
  assert.throws(() => analyze(dsPaired, { goal: 'two', valueCol: 'vleze', groupCol: 'pacient' }), /není značka skupiny/);
  assert.throws(() => analyze(dsPaired, { goal: 'paired', valueCol: 'nic', col2: 'vsede' }), /neexistuje/);
});

test('Wizard: široký formát u více skupin odkáže na opakovaná měření', async () => {
  const { readFileSync } = await import('node:fs');
  const ds = toDataset(parseCSV(readFileSync(new URL('../examples/hodnoceni-osleni-svitidla.csv', import.meta.url), 'utf8')));
  assert.throws(() => analyze(ds, { goal: 'multi', valueCol: 'svitidlo_1', groupCol: 'pozorovatel' }), /není značka skupiny[\s\S]*Opakovaná měření/);
});

test('Wizard: srozumitelné chyby u skupin, kategorií a chybějícího sloupce', async () => {
  const { readFileSync } = await import('node:fs');
  const L = f => toDataset(parseCSV(readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8')));
  const tri = L('jas-monitoru-tri-modely.csv'), dve = L('pupila-vekove-skupiny.csv');
  assert.throws(() => analyze(tri, { goal: 'two', groupCol: 'model', valueCol: 'jas_cd_m2' }), /nalezeno 3\)\. Pro 3 skupiny zvolte cíl „Porovnání tří/);
  assert.throws(() => analyze(dve, { goal: 'multi', groupCol: 'skupina', valueCol: 'pupila_mm' }), /Pro 2 skupiny zvolte cíl „Porovnání dvou/);
  assert.throws(() => analyze(dve, { goal: 'two', groupCol: 'pupila_mm', valueCol: 'pupila_mm' }), /dva různé sloupce/);
  assert.throws(() => analyze(dve, { goal: 'paired', valueCol: 'pupila_mm', col2: '' }), /Není vybrán sloupec/);
  const a = L('amplituda-akomodace-den.csv');
  assert.throws(() => analyze(a, { goal: 'cat', factorA: 'osoba', factorB: 'rano_D' }), /„osoba“ má každou hodnotu jen jednou/);
  assert.throws(() => analyze(dve, { goal: 'cat', factorA: 'skupina', factorB: 'pupila_mm' }), /„pupila_mm“ obsahuje měřené hodnoty/);
});

test('Wizard: tíž pacienti ve všech skupinách vyvolají upozornění na závislost', async () => {
  const { readFileSync } = await import('node:fs');
  const ds = toDataset(parseCSV(readFileSync(new URL('../examples/nitroocni-tlak-tonometry.csv', import.meta.url), 'utf8')));
  const r = analyze(ds, { goal: 'multi', groupCol: 'tonometr', valueCol: 'IOP_mmHg' });
  assert.ok(r.warnings.some(w => /„pacient“ naznačuje/.test(w)));
  const z = toDataset(parseCSV(readFileSync(new URL('../examples/zrakova-ostrost-typ-korekce.csv', import.meta.url), 'utf8')));
  assert.ok(!analyze(z, { goal: 'multi', groupCol: 'korekce', valueCol: 'visus_logMAR' }).warnings.some(w => /naznačuje/.test(w)));
});

test('Wizard: kontingenční tabulka odmítne plán pokusu', async () => {
  const { readFileSync } = await import('node:fs');
  const ds = toDataset(parseCSV(readFileSync(new URL('../examples/nitroocni-tlak-tonometry.csv', import.meta.url), 'utf8')));
  assert.throws(() => analyze(ds, { goal: 'cat', factorA: 'pacient', factorB: 'tonometr' }), /plán pokusu[\s\S]*Dvoufaktorové srovnání/);
});

test('Protokol: HTML je escapovane', () => {
  const csv = 'g;x\n' + [...A.map(v => '<b>;' + v), ...B.map(v => 'B;' + v)].join('\n');
  const r = analyze(toDataset(parseCSV(csv)), { goal: 'two', valueCol: 'x', groupCol: 'g' });
  const body = renderReportBody(r);
  assert.ok(body.includes('&lt;b&gt;') && !body.includes('<b>&lt;'));
  const html = renderProtocol(r, { fileName: 'a<b>.csv', date: 'dnes' });
  assert.ok(html.startsWith('<!DOCTYPE html>') && html.includes('a&lt;b&gt;.csv'));
});
