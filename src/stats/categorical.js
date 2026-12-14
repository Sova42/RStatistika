import { lgamma, normCdf } from './distributions.js';
import { chi2Sf } from './extra.js';

const keyOf = v => String(v ?? '').trim();

// Kontingenční tabulka ze dvou sloupců (každý řádek je jeden subjekt). Prázdné hodnoty se vynechají.
export function contingency(a, b) {
  const rows = [], cols = [], pairs = [];
  a.forEach((v, i) => {
    const x = keyOf(v), y = keyOf(b[i]);
    if (x === '' || y === '' || x === 'NaN' || y === 'NaN') return;
    if (!rows.includes(x)) rows.push(x);
    if (!cols.includes(y)) cols.push(y);
    pairs.push([x, y]);
  });
  const table = rows.map(() => cols.map(() => 0));
  for (const [x, y] of pairs) table[rows.indexOf(x)][cols.indexOf(y)]++;
  return { rows, cols, table, n: pairs.length };
}

export function expectedCounts(table) {
  const rs = table.map(r => r.reduce((s, v) => s + v, 0));
  const cs = table[0].map((_, j) => table.reduce((s, r) => s + r[j], 0));
  const n = rs.reduce((s, v) => s + v, 0);
  return table.map((r, i) => r.map((_, j) => (rs[i] * cs[j]) / n));
}

// Pearsonův χ² test nezávislosti. U tabulky 2 × 2 s Yatesovou opravou (shodně se scipy.stats.chi2_contingency).
export function chi2Independence(table, { correction = true } = {}) {
  const E = expectedCounts(table);
  const r = table.length, c = table[0].length, df = (r - 1) * (c - 1);
  const yates = correction && df === 1;
  let chi2 = 0;
  table.forEach((row, i) => row.forEach((o, j) => {
    let d = Math.abs(o - E[i][j]);
    if (yates) d = Math.max(0, d - 0.5);
    chi2 += (d * d) / E[i][j];
  }));
  const n = table.flat().reduce((s, v) => s + v, 0);
  let chi2Raw = 0;
  table.forEach((row, i) => row.forEach((o, j) => { chi2Raw += (o - E[i][j]) ** 2 / E[i][j]; }));
  const cramerV = Math.sqrt(chi2Raw / (n * Math.min(r - 1, c - 1)));
  const flat = E.flat();
  return {
    chi2, df, p: df > 0 ? chi2Sf(chi2, df) : 1, yates, expected: E, cramerV,
    minExpected: Math.min(...flat), shareBelow5: flat.filter(e => e < 5).length / flat.length,
  };
}

const lchoose = (n, k) => lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);

// Fisherův exaktní test pro tabulku 2 × 2, oboustranný (součet pravděpodobností tabulek ne pravděpodobnějších než pozorovaná),
// shodně se scipy.stats.fisher_exact.
export function fisherExact(table) {
  if (table.length !== 2 || table[0].length !== 2) throw new Error('Fisherův exaktní test je implementován jen pro tabulku 2 × 2.');
  const [[a, b], [c, d]] = table;
  const r1 = a + b, r2 = c + d, c1 = a + c, n = r1 + r2;
  const lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1);
  const lp = k => lchoose(r1, k) + lchoose(r2, c1 - k) - lchoose(n, c1);
  const pObs = lp(a);
  let p = 0, pLess = 0, pGreater = 0;
  for (let k = lo; k <= hi; k++) {
    const pk = Math.exp(lp(k));
    if (lp(k) <= pObs + 1e-7 * Math.abs(pObs) + 1e-12) p += pk;
    if (k <= a) pLess += pk;
    if (k >= a) pGreater += pk;
  }
  const oddsRatio = b * c === 0 ? (a * d === 0 ? NaN : Infinity) : (a * d) / (b * c);
  return { p: Math.min(1, p), pLess: Math.min(1, pLess), pGreater: Math.min(1, pGreater), oddsRatio };
}

// Post-hoc pro tabulku r × c: upravená standardizovaná rezidua (Haberman 1973), (O − E) / √(E (1 − ř/n) (1 − s/n)),
// p-hodnoty z normálního rozdělení s Bonferroniho korekcí přes všechny buňky.
export function adjustedResiduals(table, alpha = 0.05) {
  const E = expectedCounts(table);
  const rs = table.map(r => r.reduce((s, v) => s + v, 0));
  const cs = table[0].map((_, j) => table.reduce((s, r) => s + r[j], 0));
  const n = rs.reduce((s, v) => s + v, 0), m = table.length * table[0].length;
  const cells = [];
  table.forEach((row, i) => row.forEach((o, j) => {
    const residual = (o - E[i][j]) / Math.sqrt(E[i][j] * (1 - rs[i] / n) * (1 - cs[j] / n));
    const pRaw = Math.min(1, 2 * normCdf(-Math.abs(residual)));
    cells.push({ i, j, observed: o, expected: E[i][j], residual, pRaw, p: Math.min(1, m * pRaw) });
  }));
  return { method: 'Upravená standardizovaná rezidua (Bonferroniho korekce)', cells, alpha, pLabel: 'p (Bonferroni)' };
}
