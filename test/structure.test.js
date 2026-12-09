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
  assert.match(feasibleGoals(ds).find(g => g.goal === 'repeated').text, /alespoň 3 číselné sloupce, soubor jich má 2/);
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
