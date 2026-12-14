import { clean, mean, variance } from './descriptive.js';
import { normCdf, fSf, lgamma } from './distributions.js';
import { permutationTest } from './smallsample.js';
import { holm } from './dunn.js';

const PHI = z => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

function logG(s, nu) {
  return Math.log(2) + (nu / 2) * Math.log(nu / 2) - lgamma(nu / 2) + (nu - 1) * Math.log(s) - nu * s * s / 2;
}
function simpson(f, a, b, n) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return s * h / 3;
}

function rangeCdf(w, k) {
  if (w <= 0) return 0;
  return k * simpson(z => PHI(z) * Math.max(normCdf(z) - normCdf(z - w), 0) ** (k - 1), -8, 8 + 0, 160);
}

export function ptukey(q, k, df) {
  if (q <= 0) return 0;
  if (!Number.isFinite(df)) return rangeCdf(q, k);
  let lo = 1, hi = 1;
  const peak = Math.max(...[0.5, 0.8, 1, 1.2].map(s => logG(s, df)));
  while (hi < 40 && logG(hi, df) > peak - 40) hi += 0.05;
  lo = 1;
  while (lo > 0.01 && logG(lo, df) > peak - 40) lo -= 0.05;
  lo = Math.max(lo, 1e-6);
  const p = simpson(s => Math.exp(logG(s, df)) * rangeCdf(q * s, k), lo, hi, 240);
  return Math.min(1, Math.max(0, p));
}

export function qtukey(p, k, df) {
  let lo = 0, hi = 5;
  while (ptukey(hi, k, df) < p && hi < 200) hi *= 2;
  for (let i = 0; i < 45; i++) {
    const mid = (lo + hi) / 2;
    if (ptukey(mid, k, df) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

function prep(groups) {
  return groups.map(g => {
    const v = clean(g.values);
    return { name: g.name, n: v.length, mean: mean(v), variance: variance(v) };
  });
}

export function tukeyHSD(groups, alpha = 0.05) {
  const g = prep(groups), k = g.length, N = g.reduce((s, x) => s + x.n, 0), df = N - k;
  const msw = g.reduce((s, x) => s + (x.n - 1) * x.variance, 0) / df;
  const qc = qtukey(1 - alpha, k, df), rows = [];
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
    const diff = g[i].mean - g[j].mean, se = Math.sqrt(msw / 2 * (1 / g[i].n + 1 / g[j].n));
    rows.push({ a: g[i].name, b: g[j].name, diff, p: 1 - ptukey(Math.abs(diff) / se, k, df), lo: diff - qc * se, hi: diff + qc * se, df });
  }
  return { method: 'Tukey HSD', rows, alpha };
}

export function gamesHowell(groups, alpha = 0.05) {
  const g = prep(groups), k = g.length, rows = [];
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
    const a = g[i].variance / g[i].n, b = g[j].variance / g[j].n;
    const df = (a + b) ** 2 / (a * a / (g[i].n - 1) + b * b / (g[j].n - 1));
    const diff = g[i].mean - g[j].mean, se = Math.sqrt((a + b) / 2), qc = qtukey(1 - alpha, k, df);
    rows.push({ a: g[i].name, b: g[j].name, diff, p: 1 - ptukey(Math.abs(diff) / se, k, df), lo: diff - qc * se, hi: diff + qc * se, df });
  }
  return { method: 'Games-Howell', rows, alpha };
}

// Po permutačním F-testu: exaktní permutační testy rozdílu průměrů pro všechny dvojice, Holmova korekce.
export function pairwisePermutation(groups, alpha = 0.05) {
  const g = groups.map(x => ({ name: x.name, v: clean(x.values) })), rows = [];
  let exact = true;
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
    const r = permutationTest(g[i].v, g[j].v);
    exact = exact && r.exact;
    rows.push({ a: g[i].name, b: g[j].name, diff: mean(g[i].v) - mean(g[j].v), pRaw: r.p });
  }
  const adj = holm(rows.map(r => r.pRaw));
  rows.forEach((r, i) => { r.p = adj[i]; });
  return { method: `Párové permutační testy (${exact ? 'přesné' : 'Monte Carlo'}, Holmova korekce)`, rows, alpha, pLabel: 'p (Holm)' };
}

function invert(A) {
  const m = A.length, M = A.map((r, i) => [...r, ...A.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < m; c++) {
    let piv = c;
    for (let r = c + 1; r < m; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-10) throw new Error('Návrh je singulární (chybí kombinace úrovní faktorů).');
    [M[c], M[piv]] = [M[piv], M[c]];
    const d = M[c][c];
    for (let q = 0; q < 2 * m; q++) M[c][q] /= d;
    for (let r = 0; r < m; r++) {
      if (r === c || M[r][c] === 0) continue;
      const f = M[r][c];
      for (let q = 0; q < 2 * m; q++) M[r][q] -= f * M[c][q];
    }
  }
  return M.map(r => r.slice(m));
}

// Lineární model dvoufaktorové ANOVA (kódování součtem nula, shodně s twoWayAnova) pro odhady a kontrasty.
function twoWayFit(y, a, b, interaction) {
  const la = [...new Set(a)], lb = [...new Set(b)];
  const eff = (i, k) => Array.from({ length: k - 1 }, (_, c) => (i === c ? 1 : i === k - 1 ? -1 : 0));
  const xOf = (i, j) => {
    const ea = eff(i, la.length), eb = eff(j, lb.length);
    return [1, ...ea, ...eb, ...(interaction ? ea.flatMap(x => eb.map(z => x * z)) : [])];
  };
  const X = y.map((_, r) => xOf(la.indexOf(a[r]), lb.indexOf(b[r]))), p = X[0].length, N = y.length;
  const XtX = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[i] * r[j], 0)));
  const inv = invert(XtX);
  const Xty = Array.from({ length: p }, (_, i) => X.reduce((s, r, q) => s + r[i] * y[q], 0));
  const beta = inv.map(r => r.reduce((s, v, j) => s + v * Xty[j], 0));
  const dot = (u, v) => u.reduce((s, x, i) => s + x * v[i], 0);
  const rss = X.reduce((s, r, q) => s + (y[q] - dot(r, beta)) ** 2, 0), df = N - p;
  if (df <= 0) throw new Error('Nedostatek měření pro odhad modelu (chybí opakování v buňkách).');
  const mse = rss / df;
  const contrast = L => ({ est: dot(L, beta), se: Math.sqrt(mse * dot(L, inv.map(r => dot(r, L)))) });
  return { la, lb, xOf, contrast, df, mse };
}

const avgVec = vs => vs[0].map((_, i) => vs.reduce((s, v) => s + v[i], 0) / vs.length);

// Tukeyho srovnání úrovní jednoho faktoru dvoufaktorové ANOVA (Tukey-Kramer nad odhadnutými marginálními průměry,
// reziduální rozptyl celého modelu). Se `simple: true` srovnává úrovně faktoru zvlášť v každé úrovni druhého faktoru
// (jednoduché efekty, rodina = jedna úroveň druhého faktoru), shodně s emmeans: pairs(emmeans(m, ~ A | B)).
export function twoWayPostHoc(y, a, b, { factor = 'A', interaction = true, simple = false, alpha = 0.05 } = {}) {
  const fit = twoWayFit(y, a, b, interaction);
  const levels = factor === 'A' ? fit.la : fit.lb, other = factor === 'A' ? fit.lb : fit.la, k = levels.length;
  const x = (i, j) => (factor === 'A' ? fit.xOf(i, j) : fit.xOf(j, i));
  const qc = qtukey(1 - alpha, k, fit.df), rows = [];
  const vecs = simple ? other.map((_, j) => ({ slice: other[j], at: i => x(i, j) })) : [{ slice: null, at: i => avgVec(other.map((_, j) => x(i, j))) }];
  for (const { slice, at } of vecs) {
    const L = levels.map((_, i) => at(i));
    for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
      const { est, se } = fit.contrast(L[i].map((v, q) => v - L[j][q]));
      const half = qc / Math.SQRT2 * se;
      rows.push({ ...(slice !== null ? { slice } : {}), a: levels[i], b: levels[j], diff: est, p: 1 - ptukey(Math.SQRT2 * Math.abs(est) / se, k, fit.df), lo: est - half, hi: est + half, df: fit.df });
    }
  }
  return { method: simple ? 'Tukey HSD, jednoduché efekty' : 'Tukey HSD, odhadnuté marginální průměry', rows, alpha, diffLabel: 'rozdíl odhadnutých průměrů' };
}

export function welchAnova(groups) {
  const g = prep(groups), k = g.length;
  const w = g.map(x => x.n / x.variance), W = w.reduce((s, v) => s + v, 0);
  const mw = w.reduce((s, v, i) => s + v * g[i].mean, 0) / W;
  const A = w.reduce((s, v, i) => s + v * (g[i].mean - mw) ** 2, 0) / (k - 1);
  const lam = w.reduce((s, v, i) => s + (1 - v / W) ** 2 / (g[i].n - 1), 0);
  const F = A / (1 + 2 * (k - 2) / (k * k - 1) * lam), df1 = k - 1, df2 = (k * k - 1) / (3 * lam);
  return { F, df1, df2, p: fSf(F, df1, df2) };
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d = 4) => (Number.isFinite(v) ? v.toLocaleString('cs-CZ', { maximumFractionDigits: d }) : '-');
const fmtP = p => (p < 0.0001 ? '< 0,0001' : num(p, 4));

function renderCells(ph) {
  const rows = ph.cells.map(c => `<tr><td>${esc(c.row)}</td><td>${esc(c.col)}</td><td>${num(c.observed)}</td><td>${num(c.expected)}</td><td>${num(c.residual, 3)}</td><td>${fmtP(c.p)}</td><td>${c.p < ph.alpha ? (c.residual > 0 ? 'ano, víc' : 'ano, méně') : 'ne'}</td></tr>`).join('');
  return `<table><tr><th>${esc(ph.rowLabel)}</th><th>${esc(ph.colLabel)}</th><th>pozorováno</th><th>očekáváno</th><th>upravené reziduum</th><th>${esc(ph.pLabel || 'p (upravené)')}</th><th>významné</th></tr>${rows}</table>`;
}

function renderPairs(ph) {
  const hasCI = ph.rows.every(r => Number.isFinite(r.lo) && Number.isFinite(r.hi));
  const hasSlice = ph.rows.some(r => r.slice !== undefined);
  const rows = ph.rows.map(r => `<tr>${hasSlice ? `<td>${esc(r.slice)}</td>` : ''}<td>${esc(r.a)} vs. ${esc(r.b)}</td><td>${num(r.diff)}</td>${hasCI ? `<td>[${num(r.lo)}; ${num(r.hi)}]</td>` : ''}<td>${fmtP(r.p)}</td><td>${r.p < ph.alpha ? 'ano' : 'ne'}</td></tr>`).join('');
  return `<table><tr>${hasSlice ? `<th>${esc(ph.sliceLabel || 'úroveň')}</th>` : ''}<th>Dvojice</th><th>${esc(ph.diffLabel || 'rozdíl průměrů')}</th>${hasCI ? `<th>${num((1 - ph.alpha) * 100, 1)} % CI</th>` : ''}<th>${esc(ph.pLabel || 'p (upravené)')}</th><th>významné</th></tr>${rows}</table>`;
}

export function renderPostHoc(report) {
  const list = report && report.postHoc ? [report.postHoc].flat() : [];
  return list.map(ph => `<h2>${esc(ph.title || `Post-hoc srovnání (${ph.method})`)}</h2>
<p><small>${esc(ph.reason)}</small></p>
${ph.cells ? renderCells(ph) : renderPairs(ph)}`).join('\n');
}
