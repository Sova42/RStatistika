import { mean, median, clean } from './descriptive.js';
import { normQuantile, chi2Sf } from './extra.js';
import { normCdf } from './distributions.js';
import { oneWayAnova } from './tests.js';

const poly = (cc, x) => cc.reduceRight((acc, c) => acc * x + c, 0);

export function shapiroWilk(values) {
  const x = clean(values).sort((p, q) => p - q), n = x.length;
  if (n < 3) throw new Error('Shapiro-Wilk vyzaduje n >= 3');
  const range = x[n - 1] - x[0];
  if (range < 1e-19) throw new Error('Vsechny hodnoty jsou stejne');
  const nn2 = Math.floor(n / 2), a = new Array(nn2);
  if (n === 3) a[0] = Math.SQRT1_2;
  else {
    const m = Array.from({ length: nn2 }, (_, i) => normQuantile((i + 1 - 0.375) / (n + 0.25)));
    const summ2 = 2 * m.reduce((s, v) => s + v * v, 0), ss = Math.sqrt(summ2), rsn = 1 / Math.sqrt(n);
    const a1 = poly([0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056], rsn) - m[0] / ss;
    let i1, fac;
    if (n > 5) {
      i1 = 2;
      const a2 = -m[1] / ss + poly([0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633], rsn);
      fac = Math.sqrt((summ2 - 2 * m[0] ** 2 - 2 * m[1] ** 2) / (1 - 2 * a1 * a1 - 2 * a2 * a2));
      a[1] = a2;
    } else { i1 = 1; fac = Math.sqrt((summ2 - 2 * m[0] ** 2) / (1 - 2 * a1 * a1)); }
    a[0] = a1;
    for (let i = i1; i < nn2; i++) a[i] = -m[i] / fac;
  }
  const mu = mean(x), ssd = x.reduce((s, v) => s + (v - mu) ** 2, 0);
  let b = 0;
  for (let i = 0; i < nn2; i++) b += a[i] * (x[n - 1 - i] - x[i]);
  const W = Math.min(1, b * b / ssd);
  let p;
  if (n === 3) p = Math.max(0, 1.90985931710274 * (Math.asin(Math.sqrt(W)) - 1.04719755119660));
  else {
    const y = Math.log(1 - W), xx = Math.log(n);
    let m, s;
    if (n <= 11) {
      const gam = poly([-2.273, 0.459], n);
      if (y >= gam) return { W, p: 1e-99, n };
      m = poly([0.544, -0.39978, 0.025054, -6.714e-4], n);
      s = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n));
      p = 1 - normCdf((-Math.log(gam - y) - m) / s);
    } else {
      m = poly([-1.5861, -0.31082, -0.083751, 0.0038915], xx);
      s = Math.exp(poly([-0.4803, -0.082676, 0.0030302], xx));
      p = 1 - normCdf((y - m) / s);
    }
  }
  return { W, p, n };
}

export function levene(groups) {
  const g = groups.map(clean);
  const dev = g.map(x => { const md = median(x); return x.map(v => Math.abs(v - md)); });
  const r = oneWayAnova(dev);
  return { F: r.F, df1: r.df1, df2: r.df2, p: r.p };
}

export function kruskalWallis(groups) {
  const g = groups.map(clean), N = g.reduce((s, x) => s + x.length, 0);
  const all = g.flatMap((x, gi) => x.map(v => [v, gi])).sort((p, q) => p[0] - q[0]);
  const rankSum = new Array(g.length).fill(0); let tieSum = 0;
  for (let i = 0; i < all.length;) {
    let j = i; while (j + 1 < all.length && all[j + 1][0] === all[i][0]) j++;
    const rk = (i + j) / 2 + 1, t = j - i + 1;
    for (let k = i; k <= j; k++) rankSum[all[k][1]] += rk;
    tieSum += t ** 3 - t; i = j + 1;
  }
  let H = 12 / (N * (N + 1)) * g.reduce((s, x, i) => s + rankSum[i] ** 2 / x.length, 0) - 3 * (N + 1);
  H /= 1 - tieSum / (N ** 3 - N);
  const df = g.length - 1;
  return { H, df, p: chi2Sf(H, df) };
}
