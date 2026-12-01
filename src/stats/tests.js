import { mean, variance, clean } from './descriptive.js';
import { tTwoSidedP, normCdf, fSf } from './distributions.js';

export function welchT(a, b) {
  a = clean(a); b = clean(b);
  const va = variance(a) / a.length, vb = variance(b) / b.length;
  const t = (mean(a) - mean(b)) / Math.sqrt(va + vb);
  const df = (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1));
  return { t, df, p: tTwoSidedP(t, df) };
}

export function pairedT(a, b) {
  const d = a.map((v, i) => v - b[i]).filter(Number.isFinite);
  const n = d.length, t = mean(d) / Math.sqrt(variance(d) / n);
  return { t, df: n - 1, p: tTwoSidedP(t, n - 1) };
}

function ranks(x) {
  const idx = x.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
  const r = new Array(x.length); const ties = [];
  for (let i = 0; i < idx.length;) {
    let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const rk = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = rk;
    ties.push(j - i + 1); i = j + 1;
  }
  return { r, ties };
}

export function mannWhitney(a, b) {
  a = clean(a); b = clean(b);
  const n1 = a.length, n2 = b.length, N = n1 + n2;
  const { r, ties } = ranks([...a, ...b]);
  const R1 = r.slice(0, n1).reduce((s, v) => s + v, 0);
  const U1 = R1 - n1 * (n1 + 1) / 2, U = Math.min(U1, n1 * n2 - U1);
  const tieCorr = ties.reduce((s, t) => s + (t ** 3 - t), 0) / (N * (N - 1));
  const sigma = Math.sqrt(n1 * n2 / 12 * (N + 1 - tieCorr));
  const z = (Math.abs(U1 - n1 * n2 / 2) - 0.5) / sigma;
  return { U, z, p: Math.min(1, 2 * (1 - normCdf(Math.max(z, 0)))), approx: true };
}

export function oneWayAnova(groups) {
  const g = groups.map(clean), k = g.length, N = g.reduce((s, x) => s + x.length, 0);
  const grand = g.flat().reduce((s, v) => s + v, 0) / N;
  const ssb = g.reduce((s, x) => s + x.length * (mean(x) - grand) ** 2, 0);
  const ssw = g.reduce((s, x) => s + x.reduce((q, v) => q + (v - mean(x)) ** 2, 0), 0);
  const df1 = k - 1, df2 = N - k, F = (ssb / df1) / (ssw / df2);
  return { F, df1, df2, p: fSf(F, df1, df2), ssb, ssw };
}
