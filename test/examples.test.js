import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseCSV, toDataset } from '../src/csv.js';
import { suggestMethods, analyze } from '../src/wizard.js';
import { METHODS } from '../src/methods.js';
import { EXAMPLES, EXAMPLES_DIR, exampleFiles, exampleUrl, exampleHref, fetchExample } from '../src/examples.js';

const load = file => toDataset(parseCSV(readFileSync(new URL(`../${EXAMPLES_DIR}${file}`, import.meta.url), 'utf8')));

test('každá metoda má vzorový soubor a každý soubor ve složce examples je použitý', () => {
  const ids = Object.values(METHODS).flat().map(m => m.id);
  assert.deepEqual(Object.keys(EXAMPLES).sort(), [...ids].sort());
  const onDisk = readdirSync(new URL(`../${EXAMPLES_DIR}`, import.meta.url)).filter(f => f.endsWith('.csv')).sort();
  assert.deepEqual(exampleFiles().sort(), onDisk);
  for (const e of Object.values(EXAMPLES)) assert.ok(['optometrie', 'fotometrie'].includes(e.field));
  assert.equal(exampleUrl('welch'), 'examples/pupila-vekove-skupiny.csv');
  assert.equal(exampleUrl('neexistuje'), null);
});

test('vložené vzorové soubory (offline verze): odkaz na blob a čtení bez sítě', async () => {
  assert.equal(exampleHref('pupila-vekove-skupiny.csv'), 'examples/pupila-vekove-skupiny.csv');
  globalThis.RSTAT_EMBEDDED_EXAMPLES = { 'a.csv': 'x;y\n1;2\n' };
  try {
    assert.match(exampleHref('a.csv'), /^blob:/);
    const res = await fetchExample('examples/a.csv');
    assert.equal(new TextDecoder().decode(await res.arrayBuffer()), 'x;y\n1;2\n');
  } finally {
    delete globalThis.RSTAT_EMBEDDED_EXAMPLES;
  }
});

test('vzorové soubory jsou v offline cache service workeru', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of exampleFiles()) assert.ok(sw.includes(`'${EXAMPLES_DIR}${f}'`), f);
  assert.ok(sw.includes("'src/examples.js'") && sw.includes("'src/zip.js'") && sw.includes("'src/structure.js'") && sw.includes("'src/version.js'"));
});

for (const [id, ex] of Object.entries(EXAMPLES)) {
  test(`příklad pro metodu ${id}: wizard ji nabídne bez výhrady a výpočet proběhne`, () => {
    const ds = load(ex.file);
    const s = suggestMethods(ds, ex.design);
    const opt = s.options.find(o => o.id === id);
    assert.ok(opt, `metoda ${id} není v nabídce`);
    assert.ok(opt.status === 'recommended' || opt.status === 'suitable', `${id}: ${opt.status} ${opt.note}`);
    assert.equal(Boolean(ex.manual), s.auto !== id, `${id}: wizard doporučí ${s.auto}, příznak manual nesedí`);
    const auto = analyze(ds, ex.design);
    assert.ok(auto.recommendation);
    const r = analyze(ds, { ...ex.design, method: id });
    assert.equal(r.methodChoice.byUser, id !== s.auto);
    assert.equal(r.warnings.filter(w => w.startsWith('Zvolená metoda')).length, 0);
  });
}
