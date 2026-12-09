import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformModule, bundle, buildOfflineHtml, buildOfflineZip, ENTRIES, OFFLINE_HTML } from '../tools/build-offline.mjs';
import { exampleFiles, EXAMPLES_DIR } from '../src/examples.js';

const date = new Date(2026, 11, 9);

test('verze v aplikaci odpovídá package.json', async () => {
  const { VERSION } = await import('../src/version.js');
  assert.equal(VERSION, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
});

test('transformModule: importy, aliasy a exporty', () => {
  const { deps, body } = transformModule('src/stats/x.js', "import { a, b as c } from '../y.js';\nexport const k = 1;\nexport function f() { return a + c; }\nexport async function g() {}\nconst h = 2;\n");
  assert.deepEqual(deps, ['src/y.js']);
  assert.match(body, /const \{ a, b: c \} = __m\["src\/y\.js"\];/);
  assert.match(body, /return \{ k, f, g \};/);
  assert.doesNotMatch(body, /^export /m);
  assert.throws(() => transformModule('src/z.js', "export default 1;\n"), /nepodporovaný/);
  assert.throws(() => transformModule('src/z.js', "import x from './y.js';\n"), /nepodporovaný/);
});

test('bundle: obsahuje všechny moduly, závislosti před moduly, které je používají, a je syntakticky platný', () => {
  const { modules, code } = bundle();
  for (const e of ENTRIES) assert.ok(modules.includes(e));
  assert.ok(modules.indexOf('src/stats/descriptive.js') < modules.indexOf('src/wizard.js'));
  assert.ok(modules.indexOf('src/wizard.js') < modules.indexOf('src/app.js'));
  assert.doesNotThrow(() => new Function(code));
  assert.throws(() => bundle(['a.js'], p => (p === 'a.js' ? "import { x } from './b.js';\n" : "import { y } from './a.js';\n")), /Cyklická/);
});

test('offline HTML: jeden soubor bez odkazů na další soubory, se vzorovými daty a informací o verzi', () => {
  const html = buildOfflineHtml({ version: '9.9.9', date });
  assert.doesNotMatch(html, /type="module"|href="src\/|src="src\/|rel="manifest"|apple-touch-icon/);
  assert.match(html, /<link rel="icon" href="data:image\/svg\+xml;base64,/);
  assert.equal(html.split('</script>').length, 2, 'právě jedna značka script');
  assert.match(html, /globalThis\.RSTAT_OFFLINE = true/);
  assert.match(html, /Offline verze sestavená 2026-12-0\d/);
  assert.match(html, /Autor: Zdeněk Řehoř/);
  for (const f of exampleFiles()) assert.ok(html.includes(JSON.stringify(f)), f);
  const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new Function(script));
  assert.doesNotMatch(script, /<\/script/i);
});

test('offline ZIP: aplikace, návod, licence a vzorové soubory ve složce RStatistika', async () => {
  const html = buildOfflineHtml({ version: '9.9.9', date });
  const zip = buildOfflineZip(html, { version: '9.9.9', date });
  const names = [];
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let p = v.getUint32(zip.length - 22 + 16, true);
  const count = v.getUint16(zip.length - 22 + 10, true);
  for (let i = 0; i < count; i++) {
    const len = v.getUint16(p + 28, true);
    names.push(new TextDecoder().decode(zip.subarray(p + 46, p + 46 + len)));
    p += 46 + len;
  }
  assert.deepEqual(names.slice(0, 4), [`RStatistika/${OFFLINE_HTML}`, 'RStatistika/CTIMNE.txt', 'RStatistika/LICENSE', 'RStatistika/PRIKLADY.txt']);
  assert.deepEqual(names.slice(4), exampleFiles().map(f => `RStatistika/${EXAMPLES_DIR}${f}`));
  const csv = readFileSync(new URL(`../${EXAMPLES_DIR}${exampleFiles()[0]}`, import.meta.url), 'utf8');
  assert.ok(new TextDecoder().decode(zip).includes(csv));
});
