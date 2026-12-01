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
