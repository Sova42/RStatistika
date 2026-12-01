import { parseCSV, toDataset } from './csv.js';
import { summary } from './stats/descriptive.js';

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

const fmt = v => (Number.isFinite(v) ? v.toLocaleString('cs-CZ', { maximumFractionDigits: 4 }) : '-');

document.getElementById('file').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  if (!f) return;
  const ds = toDataset(parseCSV(await f.text()));
  const rows = ds.columns.filter(c => c.type === 'numeric').map(c => ({ name: c.name, ...summary(c.values) }));
  const head = ['name', 'n', 'missing', 'mean', 'sd', 'min', 'q1', 'median', 'q3', 'max'];
  document.getElementById('preview').textContent =
    `Radku: ${ds.nRows}, sloupcu: ${ds.columns.length}\n\n` +
    head.join('\t') + '\n' +
    rows.map(r => head.map(h => (h === 'name' ? r.name : fmt(r[h]))).join('\t')).join('\n');
});
