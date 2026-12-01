export function extractSamples(ds, design) {
  const col = n => ds.columns.find(c => c.name === n);
  if (design.goal === 'one') {
    const v = col(design.valueCol);
    if (!v) return [];
    return [{ name: v.name, values: v.values.filter(Number.isFinite) }];
  }
  if (design.goal === 'paired') {
    const a = col(design.valueCol), b = col(design.col2);
    if (!a || !b) return [];
    const pairs = a.values.map((v, i) => [v, b.values[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    return [
      { name: a.name, values: pairs.map(p => p[0]), normality: false },
      { name: b.name, values: pairs.map(p => p[1]), normality: false },
      { name: 'rozdíl', values: pairs.map(p => p[0] - p[1]) },
    ];
  }
  if (design.goal === 'repeated') {
    const cols = (design.cols || []).map(col);
    if (cols.length < 3 || cols.some(c => !c)) return [];
    const keep = cols[0].values.map((_, i) => cols.every(c => Number.isFinite(c.values[i])));
    return cols.map(c => ({ name: c.name, values: c.values.filter((_, i) => keep[i]), normality: false }));
  }
  if (design.goal === 'twoway') {
    const v = col(design.valueCol), a = col(design.factorA), b = col(design.factorB);
    if (!v || !a || !b) return [];
    const map = new Map();
    v.values.forEach((val, i) => {
      const ka = String(a.values[i] ?? '').trim(), kb = String(b.values[i] ?? '').trim();
      if (!Number.isFinite(val) || ka === '' || kb === '') return;
      const key = `${ka} / ${kb}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(val);
    });
    return [...map].map(([name, values]) => ({ name, values, normality: false }));
  }
  if (design.goal === 'two' || design.goal === 'multi') {
    const v = col(design.valueCol), g = col(design.groupCol);
    if (!v || !g) return [];
    const map = new Map();
    v.values.forEach((val, i) => {
      const key = String(g.values[i] ?? '').trim();
      if (key === '' || !Number.isFinite(val)) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(val);
    });
    return [...map].map(([name, values]) => ({ name, values }));
  }
  return [];
}
