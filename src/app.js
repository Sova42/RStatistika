import { parseCSV, toDataset } from './csv.js';
import { summary } from './stats/descriptive.js';
import { analyze } from './wizard.js';
import { renderReportBody, renderProtocol } from './protocol.js';
import { extractSamples } from './samples.js';
import { renderCharts } from './charts.js';
import { renderPostHoc } from './stats/posthoc.js';

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

const $ = id => document.getElementById(id);
const fmt = v => (Number.isFinite(v) ? v.toLocaleString('cs-CZ', { maximumFractionDigits: 4 }) : '-');
let ds = null, fileName = '', lastReport = null, lastExtra = '', printFrame = null;

function fillSelect(sel, cols) {
  sel.innerHTML = cols.map(c => `<option></option>`).join('');
  [...sel.options].forEach((o, i) => { o.value = cols[i].name; o.textContent = cols[i].name; });
}

function updateVisibility() {
  const g = $('goal').value;
  $('row-value').hidden = g === 'describe';
  $('row-group').hidden = !(g === 'two' || g === 'multi');
  $('row-col2').hidden = g !== 'paired';
}

function buildProtocol() {
  return renderProtocol(lastReport, { fileName, date: new Date().toLocaleString('cs-CZ'), extraHtml: lastExtra });
}

$('file').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  if (!f) return;
  fileName = f.name;
  ds = toDataset(parseCSV(await f.text()));
  const numeric = ds.columns.filter(c => c.type === 'numeric');
  const head = ['name', 'n', 'missing', 'mean', 'sd', 'min', 'q1', 'median', 'q3', 'max'];
  $('preview').textContent = `Řádků: ${ds.nRows}, sloupců: ${ds.columns.length}\n\n` + head.join('\t') + '\n' +
    numeric.map(c => { const s = { name: c.name, ...summary(c.values) }; return head.map(h => (h === 'name' ? s.name : fmt(s[h]))).join('\t'); }).join('\n');
  fillSelect($('value'), numeric);
  fillSelect($('col2'), numeric);
  fillSelect($('group'), ds.columns);
  if (numeric.length > 1) $('col2').selectedIndex = 1;
  $('step-setup').hidden = false;
  $('step-result').hidden = true;
  updateVisibility();
});

$('goal').addEventListener('change', updateVisibility);

$('run').addEventListener('click', () => {
  $('step-result').hidden = false;
  $('error').textContent = '';
  $('report').innerHTML = '';
  $('download').hidden = true;
  $('pdf').hidden = true;
  try {
    const design = {
      goal: $('goal').value, valueCol: $('value').value, groupCol: $('group').value,
      col2: $('col2').value, alpha: Number($('alpha').value) || 0.05,
    };
    lastReport = analyze(ds, design);
    lastExtra = renderPostHoc(lastReport) + renderCharts(extractSamples(ds, design));
    $('report').innerHTML = renderReportBody(lastReport) + lastExtra;
    $('download').hidden = false;
    $('pdf').hidden = false;
  } catch (e) {
    $('error').textContent = e.message;
  }
});

$('download').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buildProtocol()], { type: 'text/html' }));
  a.download = 'protokol.html';
  a.click();
  URL.revokeObjectURL(a.href);
});

$('pdf').addEventListener('click', () => {
  if (printFrame) printFrame.remove();
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.onload = () => {
    const w = frame.contentWindow;
    const base = fileName.replace(/\.[^.]+$/, '') || 'protokol';
    w.document.title = `Protokol ${base}`;
    w.addEventListener('afterprint', () => { frame.remove(); if (printFrame === frame) printFrame = null; });
    w.focus();
    w.print();
  };
  frame.srcdoc = buildProtocol();
  printFrame = frame;
  document.body.appendChild(frame);
});
