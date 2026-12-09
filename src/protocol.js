const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d = 4) => (Number.isFinite(v) ? v.toLocaleString('cs-CZ', { maximumFractionDigits: d }) : '-');
export const fmtP = p => (p < 0.0001 ? '< 0,0001' : num(p, 4));

const STATUS = { pass: 'splněno', fail: 'porušeno', skipped: 'vynecháno', info: 'informativní' };

const cell = c => (typeof c === 'number' ? num(c) : esc(c));

export function renderReportBody(r) {
  const h = [];
  if (r.groups.length) {
    h.push(`<h2>Data a popis skupin</h2>`);
    h.push('<table><tr><th>Skupina</th><th>n</th><th>chybí</th><th>průměr</th><th>SD</th><th>min</th><th>Q1</th><th>medián</th><th>Q3</th><th>max</th></tr>');
    for (const g of r.groups) {
      h.push(`<tr><td>${esc(g.name)}</td>${['n', 'missing', 'mean', 'sd', 'min', 'q1', 'median', 'q3', 'max'].map(k => `<td>${num(g[k])}</td>`).join('')}</tr>`);
    }
    h.push('</table>');
  }
  if (r.checks.length) {
    h.push('<h2>Kontrola předpokladů</h2><ul>');
    for (const c of r.checks) {
      h.push(`<li><b>${esc(c.name)}</b> (${STATUS[c.status] || c.status}): ${esc(c.text)}`);
      if (c.rows) h.push('<ul>' + c.rows.map(x => `<li>${esc(x.name)}: ${x.error ? esc(x.error) : `W = ${num(x.W)}, p = ${fmtP(x.p)}`}</li>`).join('') + '</ul>');
      h.push('</li>');
    }
    h.push('</ul>');
  }
  if (r.warnings.length) h.push('<h2>Upozornění</h2><ul>' + r.warnings.map(w => `<li>${esc(w)}</li>`).join('') + '</ul>');
  if (r.recommendation) {
    h.push(`<h2>Zvolená metoda</h2><p><b>${esc(r.recommendation.method)}</b><br>${esc(r.recommendation.reason)}</p>`);
  }
  if (r.result) {
    const x = r.result;
    h.push('<h2>Výsledek</h2><ul>');
    h.push(`<li>Metoda: ${esc(x.method)}</li>`);
    if (x.statistic) h.push(`<li>Statistika: ${Object.entries(x.statistic).map(([k, v]) => `${esc(k)} = ${num(v)}`).join(', ')}</li>`);
    if (x.bf10 !== undefined) h.push(`<li>Bayesův faktor: <b>BF10 = ${num(x.bf10, 3)}</b>, BF01 = ${num(x.bf01, 3)} (${esc(x.interpretation)})</li>`);
    if (x.ci) h.push(`<li>${num(x.ci.level * 100, 1)}% interval spolehlivosti (bootstrap, percentilový) pro ${esc(x.ci.label)}: [${num(x.ci.lo)}; ${num(x.ci.hi)}]</li>`);
    if (Number.isFinite(x.p)) h.push(`<li>p-hodnota (oboustranná): <b>${fmtP(x.p)}</b>${x.exact === true ? ` (přesná, ${x.permutations} permutací)` : x.exact === false ? ` (Monte Carlo, ${x.permutations} simulací)` : x.bootstrap ? ` (bootstrap, ${x.bootstrap} převzorkování)` : ''}</li>`);
    if (x.pOneSided !== undefined) h.push(`<li>p-hodnota (jednostranná): ${fmtP(x.pOneSided)}</li>`);
    if (x.effect) h.push(`<li>Velikost efektu: ${Object.entries(x.effect).map(([k, v]) => `${esc(k)} = ${num(v)}`).join(', ')}</li>`);
    if (x.reference) h.push(`<li>Orientačně ${esc(x.reference.method)}: F(${num(x.reference.df1)}; ${num(x.reference.df2)}) = ${num(x.reference.F)}, p = ${fmtP(x.reference.p)}</li>`);
    h.push('</ul>');
    if (r.summary) h.push(`<p>${esc(r.summary)}</p>`);
    else h.push(`<p>Na hladině významnosti α = ${num(r.alpha)} je rozdíl <b>${r.significant ? 'statisticky významný' : 'statisticky nevýznamný'}</b>.</p>`);
  }
  for (const t of r.tables || []) {
    h.push(`<h2>${esc(t.title)}</h2><table><tr>${t.head.map(x => `<th>${esc(x)}</th>`).join('')}</tr>` +
      t.rows.map(row => `<tr>${row.map(c => `<td>${cell(c)}</td>`).join('')}</tr>`).join('') + '</table>');
  }
  if (r.notes.length) h.push('<h2>Poznámky</h2><ul>' + r.notes.map(n => `<li>${esc(n)}</li>`).join('') + '</ul>');
  return h.join('\n');
}

export const PROTOCOL_CSS = [
  'body{font-family:system-ui,sans-serif;max-width:50rem;margin:2rem auto;padding:0 1rem}',
  'table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:.25rem .5rem;text-align:right}',
  'td:first-child,th:first-child{text-align:left}',
  'figure{margin:1rem 0}svg{max-width:100%;height:auto}',
  '@page{size:A4;margin:15mm}',
  '@media print{body{max-width:none;margin:0;padding:0;font-size:10.5pt}',
  'h1,h2{break-after:avoid}table,figure,svg,li{break-inside:avoid}}',
].join('');

export function renderProtocol(r, meta = {}) {
  return `<!DOCTYPE html>
<html lang="cs"><head><meta charset="utf-8"><title>Protokol – RStatistika</title><style>${PROTOCOL_CSS}</style></head>
<body>
<h1>Protokol statistického zpracování</h1>
<p>Soubor: ${esc(meta.fileName || '-')}<br>Datum: ${esc(meta.date || '-')}<br>Cíl analýzy: ${esc(r.goalLabel || '-')}<br>Hladina významnosti: α = ${num(r.alpha)}</p>
${renderReportBody(r)}
${meta.extraHtml || ''}
<hr><p><small>Vytvořeno aplikací RStatistika.</small></p>
</body></html>`;
}
