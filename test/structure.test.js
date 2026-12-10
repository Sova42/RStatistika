import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseCSV, toDataset } from '../src/csv.js';
import { feasibleGoals, goalFits, groupColumns, REQUIREMENTS, requirementExample, GOAL_NAMES } from '../src/structure.js';
import { GOALS } from '../src/wizard.js';
import { EXAMPLES, EXAMPLES_DIR } from '../src/examples.js';

const fromText = t => toDataset(parseCSV(t));
const fromFile = f => fromText(readFileSync(new URL(`../${EXAMPLES_DIR}${f}`, import.meta.url), 'utf8'));
const okGoals = ds => feasibleGoals(ds).filter(g => g.ok).map(g => g.goal);

test('popis a struktura existují pro každý cíl wizardu', () => {
  assert.deepEqual(Object.keys(GOAL_NAMES), Object.keys(GOALS));
  assert.deepEqual(Object.keys(REQUIREMENTS), Object.keys(GOALS));
  for (const goal of Object.keys(GOALS)) {
    const file = requirementExample(goal);
    assert.ok(file && existsSync(new URL(`../${EXAMPLES_DIR}${file}`, import.meta.url)), goal);
  }
});

test('ukázka struktury každého cíle tento cíl umožňuje', () => {
  for (const [goal, req] of Object.entries(REQUIREMENTS)) {
    assert.ok(goalFits(fromText(req.sample.join('\n')), goal), goal);
  }
});

test('každý vzorový soubor umožňuje cíl své metody', () => {
  for (const [id, e] of Object.entries(EXAMPLES)) {
    assert.ok(goalFits(fromFile(e.file), e.design.goal), `${id}: ${e.file}`);
  }
});

test('jeden číselný sloupec: jen popis a jednovýběrový test', () => {
  const ds = fromFile('oci-korekce-populace.csv');
  assert.deepEqual(okGoals(ds), ['describe', 'one']);
  const two = feasibleGoals(ds).find(g => g.goal === 'two');
  assert.match(two.text, /právě 2/);
  assert.deepEqual(groupColumns(ds), []);
});

test('dvě skupiny: dvouvýběrový test ano, tři skupiny ne', () => {
  const ds = fromFile('pupila-vekove-skupiny.csv');
  assert.deepEqual(okGoals(ds), ['describe', 'one', 'two']);
  assert.match(feasibleGoals(ds).find(g => g.goal === 'two').text, /skupina/);
});

test('párová data: identifikátor osoby není skupina', () => {
  const ds = fromFile('rozlisovaci-schopnost-oka.csv');
  assert.deepEqual(okGoals(ds), ['describe', 'one', 'paired']);
  assert.match(feasibleGoals(ds).find(g => g.goal === 'repeated').text, /alespoň 3 číselné sloupce s měřeními, soubor jich má 2/);
});

test('široký formát se 3 měřeními: opakovaná měření', () => {
  const ds = fromFile('amplituda-akomodace-den.csv');
  assert.deepEqual(okGoals(ds), ['describe', 'one', 'paired', 'repeated']);
});

test('dvoufaktorový soubor: číselný sloupec s málo úrovněmi slouží jako faktor', () => {
  const ds = fromFile('rychlost-cteni-osvetlenost-vek.csv');
  const g = groupColumns(ds).map(x => x.name);
  assert.deepEqual(g, ['osvetlenost_lx', 'vekova_skupina']);
  assert.ok(goalFits(ds, 'twoway'));
  assert.ok(goalFits(ds, 'two') && goalFits(ds, 'multi'));
  assert.match(feasibleGoals(ds).find(x => x.goal === 'twoway').text, /3 úrovně.*2 úrovně/);
});

test('hodnocení na stupnici v širokém formátu není značka skupiny', () => {
  const ds = fromFile('hodnoceni-osleni-svitidla.csv');
  assert.deepEqual(groupColumns(ds), []);
  assert.deepEqual(okGoals(ds), ['describe', 'one', 'paired', 'repeated']);
});

test('číselný faktor se nepočítá jako měření pro párové srovnání; u více skupin se navrhne faktor s méně úrovněmi', () => {
  const r = feasibleGoals(fromFile('rychlost-cteni-osvetlenost-vek.csv')).find(g => g.goal === 'paired');
  assert.equal(r.ok, false);
  assert.match(r.text, /„osvetlenost_lx“ je značka skupiny/);
  assert.deepEqual(feasibleGoals(fromFile('nitroocni-tlak-tonometry.csv')).find(g => g.goal === 'multi').design, { groupCol: 'tonometr', valueCol: 'IOP_mmHg' });
});

test('#9: hodnocení od mnoha pozorovatelů v širokém formátu není značka skupiny, vyvážený číselný faktor ano', () => {
  // 30 pozorovatelů × 3 svítidla, hodnocení 1–5: každá hodnota se opakuje, úrovně ale nejsou vyvážené.
  let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return 1 + Math.floor((seed / 2147483648) * 5); };
  const rows = ['pozorovatel;s1;s2;s3'];
  for (let i = 0; i < 30; i++) rows.push(`P${i};${rnd()};${rnd()};${rnd()}`);
  const ds = fromText(rows.join('\n'));
  assert.deepEqual(groupColumns(ds), []);
  assert.deepEqual(okGoals(ds), ['describe', 'one', 'paired', 'repeated']);
  // Dlouhý formát jen s číselnými sloupci: vyvážený faktor (svítidlo 1–3, každé 4×) zůstane faktorem.
  const long = fromText('svitidlo;hodnoceni\n' + [1, 2, 3].flatMap(s => [1, 2, 3, 4].map(k => `${s};${(s * k) % 5 + 1}`)).join('\n'));
  assert.ok(groupColumns(long).some(g => g.name === 'svitidlo'));
});

test('#10: plán pokusu (každá kombinace stejně často) není kontingenční tabulka', () => {
  const ds = fromFile('nitroocni-tlak-tonometry.csv');
  const c = feasibleGoals(ds).find(g => g.goal === 'cat');
  assert.equal(c.ok, false);
  assert.match(c.text, /plán pokusu/);
  assert.ok(goalFits(ds, 'twoway'));
  assert.ok(goalFits(fromFile('suche-oko-cocky-bryle.csv'), 'cat'));
});

test('neúplné kombinace faktorů: dvoufaktorové srovnání nelze', () => {
  const ds = fromText('a;b;y\nx;p;1\nx;p;2\nx;q;3\ny;p;4\ny;p;5\nz;q;6\nz;q;7');
  assert.equal(goalFits(ds, 'twoway'), false);
  assert.match(feasibleGoals(ds).find(g => g.goal === 'twoway').text, /kombinac/);
  assert.equal(goalFits(fromText('a\nx\ny'), 'describe'), false);
  assert.equal(goalFits(ds, 'neexistuje'), false);
});

test('navržené sloupce pro krok 2 vedou u vzorových souborů k výpočtu bez chyby', async () => {
  const { suggestMethods } = await import('../src/wizard.js');
  for (const [id, e] of Object.entries(EXAMPLES)) {
    const g = feasibleGoals(fromFile(e.file)).find(x => x.goal === e.design.goal);
    assert.ok(g.design, id);
    const design = { goal: e.design.goal, mu0: e.design.mu0, ...g.design };
    assert.doesNotThrow(() => suggestMethods(fromFile(e.file), design), id);
  }
  const tw = feasibleGoals(fromFile('rychlost-cteni-osvetlenost-vek.csv'));
  assert.deepEqual(tw.find(x => x.goal === 'two').design, { groupCol: 'vekova_skupina', valueCol: 'rychlost_slov_min' });
  assert.deepEqual(tw.find(x => x.goal === 'twoway').design, { factorA: 'osvetlenost_lx', factorB: 'vekova_skupina', valueCol: 'rychlost_slov_min' });
  assert.equal(tw.find(x => x.goal === 'one').design.valueCol, 'rychlost_slov_min');
});

test('převod organizace ve sloupcích na řádky: první sloupec s popisky měření je nová hlavička', async () => {
  const { transposeRows } = await import('../src/csv.js');
  const rows = parseCSV('mereni;P01;P02;P03\nrano;1,02;0,86;1,04\nvecer;1,04;0,85;1,16\n');
  const t = transposeRows(rows);
  assert.deepEqual(t, [['mereni', 'rano', 'vecer'], ['P01', '1,02', '1,04'], ['P02', '0,86', '0,85'], ['P03', '1,04', '1,16']]);
  const ds = toDataset(t);
  assert.equal(ds.nRows, 3);
  assert.deepEqual(ds.columns.map(c => c.type), ['categorical', 'numeric', 'numeric']);
  assert.ok(okGoals(ds).includes('paired'));
  assert.equal(toDataset(rows).nRows, 2);
});

test('převod organizace ve sloupcích bez popisků měření pojmenuje měření', async () => {
  const { transposeRows } = await import('../src/csv.js');
  const t = transposeRows(parseCSV('P01;P02\n1,5;2,5\n3;4\n5;\n'));
  assert.deepEqual(t, [['subjekt', 'mereni_1', 'mereni_2', 'mereni_3'], ['P01', '1,5', '3', '5'], ['P02', '2,5', '4', '']]);
  const ds = toDataset(t);
  assert.equal(ds.columns[3].missing, 1);
  assert.ok(okGoals(ds).includes('repeated'));
});
