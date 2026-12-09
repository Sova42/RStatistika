import { mean, clean, quantile } from './descriptive.js';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const resample = (x, rnd) => {
  const out = new Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[Math.floor(rnd() * x.length)];
  return out;
};

// Neparametrický bootstrap průměru jednoho souboru: percentilový interval spolehlivosti a p-hodnota testu H0: μ = μ0
// (bootstrap ze souboru posunutého na průměr μ0, Efron a Tibshirani 1993, kap. 16).
export function bootstrapMean(values, mu0 = 0, { B = 10000, alpha = 0.05, seed = 12345 } = {}) {
  const x = clean(values), n = x.length;
  if (n < 2) throw new Error('Bootstrap potřebuje alespoň 2 hodnoty.');
  const rnd = makeRng(seed), est = mean(x);
  const shifted = x.map(v => v - est + mu0);
  const stats = new Array(B);
  let extreme = 0;
  for (let i = 0; i < B; i++) {
    stats[i] = mean(resample(x, rnd));
    if (Math.abs(mean(resample(shifted, rnd)) - mu0) >= Math.abs(est - mu0) - 1e-12) extreme++;
  }
  stats.sort((a, b) => a - b);
  return { estimate: est, lo: quantile(stats, alpha / 2), hi: quantile(stats, 1 - alpha / 2), level: 1 - alpha, p: (extreme + 1) / (B + 1), B, n };
}

// Bootstrap rozdílu průměrů dvou nezávislých skupin: percentilový interval a p-hodnota testu H0: shodné průměry
// (obě skupiny posunuté na společný průměr, Efron a Tibshirani 1993, alg. 16.2).
export function bootstrapDiff(a, b, { B = 10000, alpha = 0.05, seed = 12345 } = {}) {
  a = clean(a); b = clean(b);
  if (a.length < 2 || b.length < 2) throw new Error('Bootstrap potřebuje alespoň 2 hodnoty v každé skupině.');
  const rnd = makeRng(seed), ma = mean(a), mb = mean(b), est = ma - mb;
  const all = mean([...a, ...b]);
  const a0 = a.map(v => v - ma + all), b0 = b.map(v => v - mb + all);
  const stats = new Array(B);
  let extreme = 0;
  for (let i = 0; i < B; i++) {
    stats[i] = mean(resample(a, rnd)) - mean(resample(b, rnd));
    if (Math.abs(mean(resample(a0, rnd)) - mean(resample(b0, rnd))) >= Math.abs(est) - 1e-12) extreme++;
  }
  stats.sort((x, y) => x - y);
  return { estimate: est, lo: quantile(stats, alpha / 2), hi: quantile(stats, 1 - alpha / 2), level: 1 - alpha, p: (extreme + 1) / (B + 1), B, n1: a.length, n2: b.length };
}
