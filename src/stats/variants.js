import { mean, variance, clean } from './descriptive.js';
import { tTwoSidedP, fSf, normCdf } from './distributions.js';

export function studentT(a, b) {
  a = clean(a); b = clean(b);
  const n1 = a.length, n2 = b.length, df = n1 + n2 - 2;
  const sp2 = ((n1 - 1) * variance(a) + (n2 - 1) * variance(b)) / df;
  const t = (mean(a) - mean(b)) / Math.sqrt(sp2 * (1 / n1 + 1 / n2));
  return { t, df, p: tTwoSidedP(t, df) };
}

export function brownForsytheAnova(groups) {
  const g = groups.map(clean), k = g.length;
  const n = g.map(x => x.length), N = n.reduce((s, v) => s + v, 0);
  const m = g.map(mean), v = g.map(variance);
  const grand = n.reduce((s, ni, i) => s + ni * m[i], 0) / N;
  const num = n.reduce((s, ni, i) => s + ni * (m[i] - grand) ** 2, 0);
  const c = v.map((vi, i) => (1 - n[i] / N) * vi);
  const den = c.reduce((s, x) => s + x, 0);
  const F = num / den, df1 = k - 1;
  const df2 = 1 / c.reduce((s, ci, i) => s + (ci / den) ** 2 / (n[i] - 1), 0);
  return { F, df1, df2, p: fSf(F, df1, df2) };
}

export function wilcoxonSignedRank(diffs) {
  const d = clean(diffs).filter(x => x !== 0);
  const n = d.length;
  if (n === 0) return { T: 0, W: 0, n: 0, p: 1, exact: false };
  const idx = d.map((v, i) => [Math.abs(v), i]).sort((p, q) => p[0] - q[0]);
  const rank = new Array(n);
  let tieSum = 0, hasTies = false;
  for (let i = 0; i < n;) {
    let j = i; while (j + 1 < n && idx[j + 1][0] === idx[i][0]) j++;
    const rk = (i + j) / 2 + 1, t = j - i + 1;
    for (let k = i; k <= j; k++) rank[idx[k][1]] = rk;
    if (t > 1) { hasTies = true; tieSum += t ** 3 - t; }
    i = j + 1;
  }
  const total = n * (n + 1) / 2;
  const W = d.reduce((s, v, i) => s + (v > 0 ? rank[i] : 0), 0);
  const T = Math.min(W, total - W);
  if (!hasTies && n <= 25) {
    const counts = new Array(total + 1).fill(0);
    counts[0] = 1;
    for (let r = 1; r <= n; r++) for (let s = total; s >= r; s--) counts[s] += counts[s - r];
    let cum = 0;
    for (let s = 0; s <= T; s++) cum += counts[s];
    return { T, W, n, p: Math.min(1, 2 * cum / 2 ** n), exact: true };
  }
  const mu = n * (n + 1) / 4;
  const sigma = Math.sqrt(n * (n + 1) * (2 * n + 1) / 24 - tieSum / 48);
  const z = (Math.abs(W - mu) - 0.5) / sigma;
  return { T, W, n, p: Math.min(1, 2 * (1 - normCdf(Math.max(z, 0)))), exact: false };
}
