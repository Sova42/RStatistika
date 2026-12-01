import { parseCSV } from './csv.js';

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

document.getElementById('file').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  if (!f) return;
  const rows = parseCSV(await f.text());
  document.getElementById('preview').textContent = rows.slice(0, 10).map(r => r.join(' | ')).join('\n');
});
