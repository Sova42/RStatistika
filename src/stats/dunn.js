import { clean } from './descriptive.js';
import { normCdf } from './distributions.js';

export function holm(ps) {
  const m = ps.length, order = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]);
  const adj = new Array(m);
  let run = 0;
  order.forEach(([p, i], k) => {
    run = Math.max(run, Math.min(1, (m - k) * p));
    adj[i] = run;
  });
  return adj;
}

export function dunnTest(groups, alpha = 0.05) {
  const g = groups.map(x => ({ name: x.name, v: clean(x.values) })), N = g.reduce((s, x) => s + x.v.length, 0);
  const all = g.flatMap((x, gi) => x.v.map(v => [v, gi])).sort((p, q) => p[0] - q[0]);
  const rankSum = new Array(g.length).fill(0);
  let tieSum = 0;
  for (let i = 0; i < all.length;) {
    let j = i; while (j + 1 < all.length && all[j + 1][0] === all[i][0]) j++;
    const rk = (i + j) / 2 + 1, t = j - i + 1;
    for (let k = i; k <= j; k++) rankSum[all[k][1]] += rk;
    tieSum += t ** 3 - t; i = j + 1;
  }
  const meanRank = g.map((x, i) => rankSum[i] / x.v.length);
  const A = N * (N + 1) / 12 - tieSum / (12 * (N - 1));
  const rows = [];
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
    const diff = meanRank[i] - meanRank[j];
    const z = diff / Math.sqrt(A * (1 / g[i].v.length + 1 / g[j].v.length));
    rows.push({ a: g[i].name, b: g[j].name, diff, z, pRaw: Math.min(1, 2 * normCdf(-Math.abs(z))) });
  }
  const adj = holm(rows.map(r => r.pRaw));
  rows.forEach((r, i) => { r.p = adj[i]; });
  return { method: 'Dunnův test (Holmova korekce)', rows, alpha, diffLabel: 'rozdíl průměrných pořadí', pLabel: 'p (Holm)' };
}
