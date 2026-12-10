export function detectDelimiter(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 5);
  let best = ',', bestScore = -1;
  for (const d of [';', '\t', ',', '|']) {
    const counts = lines.map(l => splitLine(l, d).length);
    const consistent = counts.every(c => c === counts[0]);
    const score = consistent ? counts[0] : 0;
    if (score > bestScore) { best = d; bestScore = score; }
  }
  return best;
}

export function splitLine(line, d) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === d) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

export function parseCSV(text, { delimiter } = {}) {
  text = text.replace(/^\uFEFF/, '');
  const d = delimiter || detectDelimiter(text);
  return text.split(/\r?\n/).filter(l => l.trim()).map(l => splitLine(l, d));
}

export function toNumber(s, decimal = ',') {
  if (s == null) return NaN;
  let t = String(s).trim().replace(/\s/g, '');
  if (t === '' || /^(na|n\/a|nan|null|-)$/i.test(t)) return NaN;
  t = decimal === ',' ? t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.') : t.replace(/,(?=\d{3}(\D|$))/g, '');
  return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t) ? Number(t) : NaN;
}

export function detectDecimal(rows) {
  let comma = 0, dot = 0;
  for (const r of rows.slice(1, 50)) for (const c of r) {
    if (/^\s*[-+]?\d+,\d+\s*$/.test(c)) comma++;
    if (/^\s*[-+]?\d+\.\d+\s*$/.test(c)) dot++;
  }
  return comma > dot ? ',' : '.';
}

// Převede soubor organizovaný „ve sloupcích“ (každý sloupec je jeden subjekt, jeho měření pod sebou)
// na organizaci „po řádcích“ (každý řádek je jeden subjekt), se kterou pracuje další zpracování.
// Názvy sloupců se stanou první sloupcem (značka subjektu). Má-li první sloupec textové popisky měření,
// stanou se novou hlavičkou; jinak se měření pojmenují mereni_1, mereni_2, …
export function transposeRows(rows) {
  if (!rows.length) return [];
  const width = Math.max(...rows.map(r => r.length));
  const body = rows.slice(1);
  const decimal = detectDecimal(rows);
  const labeled = body.some(r => {
    const v = (r[0] ?? '').trim();
    return v !== '' && !/^(na|n\/a|nan|null)$/i.test(v) && !Number.isFinite(toNumber(v, decimal));
  });
  const cell = (r, j) => (r[j] ?? '').trim();
  if (labeled) {
    const out = [];
    for (let j = 0; j < width; j++) out.push(rows.map(r => cell(r, j)));
    out[0][0] = out[0][0] || 'subjekt';
    return out;
  }
  const header = ['subjekt', ...body.map((_, i) => `mereni_${i + 1}`)];
  const out = [header];
  for (let j = 0; j < width; j++) out.push([cell(rows[0], j) || `sloupec_${j + 1}`, ...body.map(r => cell(r, j))]);
  return out;
}

export function toDataset(rows) {
  const decimal = detectDecimal(rows);
  const [header, ...body] = rows;
  const columns = header.map((name, j) => {
    const raw = body.map(r => (r[j] ?? '').trim());
    const nonEmpty = raw.filter(v => v !== '' && !/^(na|n\/a|nan|null)$/i.test(v));
    const nums = nonEmpty.map(v => toNumber(v, decimal));
    const isNum = nonEmpty.length > 0 && nums.every(Number.isFinite);
    return {
      name: name.trim() || `sloupec_${j + 1}`,
      type: isNum ? 'numeric' : 'categorical',
      values: isNum ? raw.map(v => (v === '' ? NaN : toNumber(v, decimal))) : raw,
      missing: raw.length - nonEmpty.length,
    };
  });
  return { decimal, nRows: body.length, columns };
}
