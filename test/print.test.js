import test from 'node:test';
import assert from 'node:assert/strict';
import { renderProtocol, PROTOCOL_CSS } from '../src/protocol.js';

const report = {
  goalLabel: 'Test', alpha: 0.05, groups: [{ name: 'A', n: 5, missing: 0, mean: 1, sd: 1, min: 0, q1: 0, median: 1, q3: 2, max: 2 }],
  checks: [], warnings: [], notes: [], recommendation: null, result: null,
};

test('protokol obsahuje tiskova pravidla pro A4', () => {
  const html = renderProtocol(report, { fileName: 'a.csv', date: 'dnes' });
  assert.ok(PROTOCOL_CSS.includes('@page{size:A4;margin:15mm}'));
  assert.ok(html.includes('@media print'));
  assert.ok(html.includes('break-inside:avoid'));
});

test('extraHtml je vlozeno pred zaverecnou carou a pouzivane znaky $ se nezmeni', () => {
  const extra = '<figure>cena $& $1 $$ </figure>';
  const html = renderProtocol(report, { extraHtml: extra });
  assert.ok(html.includes(extra));
  assert.ok(html.indexOf(extra) < html.indexOf('<hr>'));
  assert.equal(html.split('<hr>').length, 2);
});

test('bez extraHtml je protokol platny a bez "undefined"', () => {
  const html = renderProtocol(report);
  assert.ok(!html.includes('undefined'));
  assert.ok(html.includes('Vytvořeno aplikací RStatistika'));
});

test('nazev souboru v hlavicce je escapovan', () => {
  const html = renderProtocol(report, { fileName: '<b>x</b>.csv' });
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;.csv') && !html.includes('<b>x</b>.csv'));
});
