import { clean, mean, variance } from './descriptive.js';
import { normCdf, fSf, lgamma } from './distributions.js';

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

export function renderPostHoc(report) {
  const ph = report && report.postHoc;
  if (!ph) return '';
  const hasCI = ph.rows.every(r => Number.isFinite(r.lo) && Number.isFinite(r.hi));
  const rows = ph.rows.map(r => `<tr><td>${esc(r.a)} vs. ${esc(r.b)}</td><td>${num(r.diff)}</td>${hasCI ? `<td>[${num(r.lo)}; ${num(r.hi)}]</td>` : ''}<td>${fmtP(r.p)}</td><td>${r.p < ph.alpha ? 'ano' : 'ne'}</td></tr>`).join('');
  return `<h2>Post-hoc srovnání (${esc(ph.method)})</h2>
<p><small>${esc(ph.reason)}</small></p>
<table><tr><th>Dvojice</th><th>${esc(ph.diffLabel || 'rozdíl průměrů')}</th>${hasCI ? `<th>${num((1 - ph.alpha) * 100, 1)} % CI</th>` : ''}<th>${esc(ph.pLabel || 'p (upravené)')}</th><th>významné</th></tr>${rows}</table>`;
}
