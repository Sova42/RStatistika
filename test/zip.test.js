import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crc32, makeZip } from '../src/zip.js';
import { exampleFiles, examplesReadme, EXAMPLES, EXAMPLES_DIR } from '../src/examples.js';
import { downloadExamplesZip } from '../src/overview.js';

function readZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50);
  const count = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const dec = new TextDecoder();
  const out = [];
  for (let i = 0; i < count; i++) {
    assert.equal(v.getUint32(p, true), 0x02014b50);
    const crc = v.getUint32(p + 16, true), size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    assert.equal(v.getUint32(off, true), 0x04034b50);
    const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
    const data = bytes.subarray(start, start + size);
    assert.equal(crc32(data), crc, name);
    out.push({ name, data });
    p += 46 + nameLen;
  }
  return out;
}

test('crc32 odpovídá standardní kontrolní hodnotě', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
});

test('makeZip: soubory s diakritikou v názvu i obsahu se dají přečíst zpět', () => {
  const zip = makeZip([{ name: 'příklad.csv', data: 'a;b\n1,5;2\n' }, { name: 'prázdný.txt', data: new Uint8Array(0) }], { date: new Date(2026, 11, 9, 12, 30) });
  const files = readZip(zip);
  assert.deepEqual(files.map(f => f.name), ['příklad.csv', 'prázdný.txt']);
  assert.equal(new TextDecoder().decode(files[0].data), 'a;b\n1,5;2\n');
  assert.equal(files[1].data.length, 0);
});

test('balíček příkladů obsahuje popis a všechny vzorové soubory', async () => {
  const fakeFetch = async path => {
    const buf = readFileSync(new URL(`../${path}`, import.meta.url));
    return { ok: true, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  };
  const files = readZip(await downloadExamplesZip(fakeFetch));
  assert.deepEqual(files.map(f => f.name), ['PRIKLADY.txt', ...exampleFiles()]);
  const readme = new TextDecoder().decode(files[0].data);
  for (const e of Object.values(EXAMPLES)) assert.ok(readme.includes(e.file));
  assert.equal(readme, examplesReadme());
  const first = exampleFiles()[0];
  assert.equal(new TextDecoder().decode(files[1].data), readFileSync(new URL(`../${EXAMPLES_DIR}${first}`, import.meta.url), 'utf8'));
  await assert.rejects(downloadExamplesZip(async () => ({ ok: false })), /nepodařilo načíst/);
});
