// Sestaví offline verzi RStatistiky: jeden soubor HTML se styly, skripty a vzorovými soubory uvnitř,
// který funguje otevřením z disku (file://) bez serveru a bez internetu, a zabalí ji do ZIP.
// Použití: node tools/build-offline.mjs  ->  dist/RStatistika.html a dist/RStatistika-offline.zip

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, posix } from 'node:path';
import { makeZip } from '../src/zip.js';
import { EXAMPLES_DIR, exampleFiles, examplesReadme } from '../src/examples.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(ROOT, p), 'utf8');
export const ENTRIES = ['src/app.js', 'src/overview.js'];
export const OFFLINE_HTML = 'RStatistika.html';
export const OFFLINE_ZIP = 'RStatistika-offline.zip';

const IMPORT_RE = /^import\s*\{([^}]*)\}\s*from\s*'([^']+)';?\s*$/gm;
const EXPORT_RE = /^export\s+(?:async\s+function\s*\*?|function\s*\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm;

// Převede ES modul na funkci, která vrací jeho exporty. Podporuje jen tvary použité v src/:
// import { a, b as c } from './x.js'; a export function/const/let/class.
export function transformModule(path, code) {
  const deps = [];
  let out = code.replace(IMPORT_RE, (_, names, from) => {
    const dep = posix.normalize(posix.join(posix.dirname(path), from));
    deps.push(dep);
    const binds = names.split(',').map(s => s.trim()).filter(Boolean)
      .map(s => { const [a, b] = s.split(/\s+as\s+/); return b ? `${a}: ${b}` : a; });
    return `const { ${binds.join(', ')} } = __m[${JSON.stringify(dep)}];`;
  });
  if (/^\s*(import|export)\b/m.test(out.replace(EXPORT_RE, ''))) {
    throw new Error(`${path}: nepodporovaný tvar import/export`);
  }
  const names = [...out.matchAll(EXPORT_RE)].map(m => m[1]);
  out = out.replace(/^export\s+/gm, '');
  const body = `__m[${JSON.stringify(path)}] = (function () {\n${out}\nreturn { ${names.join(', ')} };\n})();\n`;
  return { deps, body };
}

export function bundle(entries = ENTRIES, readFn = read) {
  const done = new Set(), parts = [];
  const visit = (path, stack = []) => {
    if (done.has(path)) return;
    if (stack.includes(path)) throw new Error(`Cyklická závislost: ${[...stack, path].join(' -> ')}`);
    const { deps, body } = transformModule(path, readFn(path));
    for (const d of deps) visit(d, [...stack, path]);
    done.add(path);
    parts.push(`// ${path}\n${body}`);
  };
  for (const e of entries) visit(e);
  return { modules: [...done], code: `const __m = {};\n${parts.join('\n')}` };
}

const embedded = () => Object.fromEntries(exampleFiles().map(f => [f, read(EXAMPLES_DIR + f)]));

export function buildOfflineHtml({ version = JSON.parse(read('package.json')).version, date = new Date() } = {}) {
  let html = read('index.html');
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => `<style>\n${read(href)}</style>`);
  html = html.replace(/<link rel="manifest"[^>]*>\n?/, '').replace(/<link rel="apple-touch-icon"[^>]*>\n?/, '');
  const icon = Buffer.from(read('icons/icon.svg')).toString('base64');
  html = html.replace(/<link rel="icon" href="[^"]+"/, `<link rel="icon" href="data:image/svg+xml;base64,${icon}"`);
  const { code } = bundle();
  const pre = `globalThis.RSTAT_OFFLINE = true;\nglobalThis.RSTAT_EMBEDDED_EXAMPLES = ${JSON.stringify(embedded())};\n`;
  // "</script" uvnitř řetězců by předčasně ukončilo značku <script>; "<\/" je v JS totéž co "</".
  const safe = `${pre}${code}`.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
  const script = `<script>\n"use strict";\n${safe}</script>`;
  const scriptTags = /<script type="module" src="[^"]+"><\/script>\n?/g;
  if ((html.match(scriptTags) || []).length !== ENTRIES.length) throw new Error('index.html: nečekaný počet skriptů');
  html = html.replace(scriptTags, '').replace('</body>', () => `${script}\n</body>`);
  const stamp = date.toISOString().slice(0, 10);
  html = html.replace('</header>', `<p class="about">Offline verze ${version} (${stamp}), funguje bez připojení k internetu.</p>\n</header>`);
  return html;
}

export function offlineReadme(version) {
  return [
    `RStatistika ${version} - offline verze`,
    '',
    'Balíček statistických metod pro vyhodnocení měření.',
    'Autor: Zdeněk Řehoř, Katedra optiky, Přírodovědecká fakulta Univerzity Palackého v Olomouci.',
    'Určeno pro volné využití (licence GNU GPL v3, viz LICENSE).',
    '',
    'Spuštění: rozbalte archiv a otevřete soubor RStatistika.html v prohlížeči (Chrome, Edge, Firefox, Safari).',
    'Funguje bez internetu a bez instalace na Windows, Linuxu, macOS i v mobilních prohlížečích, které otevírají místní soubory.',
    'Data se zpracovávají jen ve vašem prohlížeči a nikam se neodesílají.',
    '',
    'Složka examples obsahuje vzorové soubory CSV pro jednotlivé metody, popis nastavení je v PRIKLADY.txt.',
    'Stejné příklady lze stáhnout i přímo v aplikaci v "Přehledu metod".',
    '',
    'Online verze: https://sova42.github.io/RStatistika/',
  ].join('\r\n');
}

export function buildOfflineZip(html, { version, date = new Date() } = {}) {
  const dir = 'RStatistika/';
  const files = [
    { name: dir + OFFLINE_HTML, data: html },
    { name: dir + 'CTIMNE.txt', data: offlineReadme(version) },
    { name: dir + 'LICENSE', data: read('LICENSE') },
    { name: dir + 'PRIKLADY.txt', data: examplesReadme() },
    ...exampleFiles().map(f => ({ name: dir + EXAMPLES_DIR + f, data: read(EXAMPLES_DIR + f) })),
  ];
  return makeZip(files, { date });
}

function main() {
  const version = JSON.parse(read('package.json')).version;
  const date = new Date();
  const html = buildOfflineHtml({ version, date });
  const zip = buildOfflineZip(html, { version, date });
  const out = join(ROOT, 'dist');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, OFFLINE_HTML), html);
  writeFileSync(join(out, OFFLINE_ZIP), zip);
  console.log(`dist/${OFFLINE_HTML}: ${html.length} znaků, dist/${OFFLINE_ZIP}: ${zip.length} B`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
