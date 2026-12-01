import { mean, variance, sd, clean } from './descriptive.js';
import { tTwoSidedP, fSf } from './distributions.js';
import { chi2Sf } from './extra.js';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function oneSampleT(values, mu0) {
  const x = clean(values), n = x.length, m = mean(x), s = sd(x);
  const t = (m - mu0) / (s / Math.sqrt(n));
  return { t, df: n - 1, p: tTwoSidedP(t, n - 1), mean: m, sd: s };
}

export function rmResiduals(rows) {
  const n = rows.length, k = rows[0].length;
  const rm = rows.map(r => mean(r));
  const cm = Array.from({ length: k }, (_, j) => mean(rows.map(r => r[j])));
  const g = mean(rm);
  return rows.flatMap((r, i) => r.map((v, j) => v - rm[i] - cm[j] + g));
}

export function rmAnova(rows) {
  const n = rows.length, k = rows[0].length;
  const rm = rows.map(r => mean(r));
  const cm = Array.from({ length: k }, (_, j) => mean(rows.map(r => r[j])));
  const g = mean(rm);
  const ssT = n * cm.reduce((s, c) => s + (c - g) ** 2, 0);
  const ssS = k * rm.reduce((s, r) => s + (r - g) ** 2, 0);
  const ssTot = rows.reduce((s, r) => s + r.reduce((q, v) => q + (v - g) ** 2, 0), 0);
  const ssE = ssTot - ssT - ssS;
  const df1 = k - 1, dfE = (k - 1) * (n - 1);
  const F = (ssT / df1) / (ssE / dfE);
  const S = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) =>
    rows.reduce((s, r) => s + (r[i] - cm[i]) * (r[j] - cm[j]), 0) / (n - 1)));
  const mi = S.map(r => mean(r));
  const mAll = mean(mi), mDiag = mean(S.map((r, i) => r[i]));
  const sumSq = S.reduce((s, r) => s + r.reduce((q, v) => q + v * v, 0), 0);
  const den = (k - 1) * (sumSq - 2 * k * mi.reduce((s, v) => s + v * v, 0) + k * k * mAll * mAll);
  let eps = (k * (mDiag - mAll)) ** 2 / den;
  if (!Number.isFinite(eps)) eps = 1;
  eps = Math.min(1, Math.max(1 / (k - 1), eps));
  return {
    F, df1, df2: dfE, p: fSf(F, df1, dfE),
    epsilon: eps, df1GG: eps * df1, df2GG: eps * dfE, pGG: fSf(F, eps * df1, eps * dfE),
    ssTime: ssT, ssSubjects: ssS, ssError: ssE, eta2p: ssT / (ssT + ssE), means: cm,
  };
}

export function friedmanTest(rows) {
  const n = rows.length, k = rows[0].length;
  const R = new Array(k).fill(0);
  let tieSum = 0;
  for (const r of rows) {
    const idx = r.map((v, j) => [v, j]).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < k;) {
      let j = i; while (j + 1 < k && idx[j + 1][0] === idx[i][0]) j++;
      const rk = (i + j) / 2 + 1, t = j - i + 1;
      for (let q = i; q <= j; q++) R[idx[q][1]] += rk;
      if (t > 1) tieSum += t ** 3 - t;
      i = j + 1;
    }
  }
  let chi2 = 12 / (n * k * (k + 1)) * R.reduce((s, v) => s + v * v, 0) - 3 * n * (k + 1);
  chi2 /= 1 - tieSum / (n * k * (k * k - 1));
  const df = k - 1;
  return { chi2, df, p: chi2Sf(chi2, df), kendallW: chi2 / (n * df), meanRanks: R.map(v => v / n) };
}

export function permutationRM(rows, { maxExact = 1000000, iterations = 20000, seed = 12345 } = {}) {
  const n = rows.length, k = rows[0].length;
  let fact = 1;
  for (let i = 2; i <= k; i++) fact *= i;
  const total = fact ** n;
  const stat = cs => cs.reduce((s, v) => s + v * v, 0);
  const obsCols = Array.from({ length: k }, (_, j) => rows.reduce((s, r) => s + r[j], 0));
  const obs = stat(obsCols), eps = 1e-9 * Math.max(1, Math.abs(obs));
  if (total <= maxExact) {
    const perms = [];
    const arr = Array.from({ length: k }, (_, i) => i);
    const gen = (a, l) => { if (l === a.length) { perms.push(a.slice()); return; } for (let i = l; i < a.length; i++) { [a[l], a[i]] = [a[i], a[l]]; gen(a, l + 1); [a[l], a[i]] = [a[i], a[l]]; } };
    gen(arr, 0);
    const cs = new Array(k).fill(0);
    let count = 0;
    const rec = s => {
      if (s === n) { if (stat(cs) >= obs - eps) count++; return; }
      for (const p of perms) {
        for (let j = 0; j < k; j++) cs[j] += rows[s][p[j]];
        rec(s + 1);
        for (let j = 0; j < k; j++) cs[j] -= rows[s][p[j]];
      }
    };
    rec(0);
    return { p: count / total, exact: true, permutations: total };
  }
  const rnd = makeRng(seed);
  let count = 0;
  for (let it = 0; it < iterations; it++) {
    const cs = new Array(k).fill(0);
    for (let s = 0; s < n; s++) {
      const a = rows[s].slice();
      for (let i = k - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      for (let j = 0; j < k; j++) cs[j] += a[j];
    }
    if (stat(cs) >= obs - eps) count++;
  }
  return { p: (count + 1) / (iterations + 1), exact: false, permutations: iterations };
}

function solve(A, b) {
  const m = A.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < m; c++) {
    let piv = c;
    for (let r = c + 1; r < m; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-10) throw new Error('Návrh je singulární (chybí kombinace úrovní faktorů).');
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < m; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let q = c; q <= m; q++) M[r][q] -= f * M[c][q];
    }
  }
  return M.map((r, i) => r[m] / r[i]);
}

function rss(X, y) {
  const p = X[0].length;
  const A = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[i] * r[j], 0)));
  const b = Array.from({ length: p }, (_, i) => X.reduce((s, r, q) => s + r[i] * y[q], 0));
  const beta = solve(A, b);
  return X.reduce((s, r, q) => s + (y[q] - r.reduce((t, v, i) => t + v * beta[i], 0)) ** 2, 0);
}

export function twoWayAnova(y, a, b, { interaction = true } = {}) {
  const N = y.length;
  const la = [...new Set(a)], lb = [...new Set(b)];
  const ia = a.map(v => la.indexOf(v)), ib = b.map(v => lb.indexOf(v));
  const effA = ia.map(i => la.slice(0, -1).map((_, c) => (i === c ? 1 : i === la.length - 1 ? -1 : 0)));
  const effB = ib.map(i => lb.slice(0, -1).map((_, c) => (i === c ? 1 : i === lb.length - 1 ? -1 : 0)));
  const blocks = { A: effA, B: effB };
  if (interaction) blocks.AB = effA.map((ra, r) => ra.flatMap(x => effB[r].map(z => x * z)));
  const build = skip => y.map((_, r) => [1, ...Object.entries(blocks).filter(([t]) => t !== skip).flatMap(([, m]) => m[r])]);
  const full = build(null);
  const rssFull = rss(full, y), pFull = full[0].length, dfE = N - pFull;
  if (dfE <= 0) throw new Error('Nedostatek měření pro odhad modelu (chybí opakování v buňkách).');
  const msE = rssFull / dfE;
  const dfOf = { A: la.length - 1, B: lb.length - 1, AB: (la.length - 1) * (lb.length - 1) };
  const rows = Object.keys(blocks).map(t => {
    const ss = rss(build(t), y) - rssFull, df = dfOf[t], F = (ss / df) / msE;
    return { term: t, ss, df, ms: ss / df, F, p: fSf(F, df, dfE), eta2p: ss / (ss + rssFull) };
  });
  const cells = new Map();
  y.forEach((v, i) => { const key = `${ia[i]}|${ib[i]}`; if (!cells.has(key)) cells.set(key, { a: la[ia[i]], b: lb[ib[i]], v: [] }); cells.get(key).v.push(v); });
  const cellStats = [...cells.values()].sort((p, q) => la.indexOf(p.a) - la.indexOf(q.a) || lb.indexOf(p.b) - lb.indexOf(q.b))
    .map(c => ({ a: c.a, b: c.b, n: c.v.length, mean: mean(c.v), sd: c.v.length > 1 ? sd(c.v) : NaN }));
  const sizes = cellStats.map(c => c.n);
  return {
    rows, error: { ss: rssFull, df: dfE, ms: msE }, levelsA: la, levelsB: lb, cells: cellStats,
    balanced: sizes.every(n => n === sizes[0]), minCell: Math.min(...sizes),
    residuals: y.map((v, i) => v - cellStats.find(c => c.a === a[i] && c.b === b[i]).mean),
  };
}
