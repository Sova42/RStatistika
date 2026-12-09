import { mean, sd, clean } from './descriptive.js';

// JZS Bayesův faktor pro t-test (Rouder et al. 2009, Psychonomic Bulletin & Review 16, 225–237):
// Cauchyho apriorní rozdělení velikosti efektu se škálou r (výchozí √2/2, „medium“, shodně s R BayesFactor).
// nEff = n (jeden výběr, páry) nebo n1·n2/(n1 + n2) (dva výběry), nu = stupně volnosti.
export function jzsBayesFactor(t, nEff, nu, { r = Math.SQRT1_2 } = {}) {
  const logNull = -((nu + 1) / 2) * Math.log1p((t * t) / nu);
  // Integrál přes g po substituci u = ln g, lichoběžníkové pravidlo na jemné síti.
  const f = u => {
    const g = Math.exp(u), a = 1 + nEff * g * r * r;
    const logv = -0.5 * Math.log(a) - ((nu + 1) / 2) * Math.log1p((t * t) / (a * nu))
      - 0.5 * Math.log(2 * Math.PI) - 1.5 * u - 1 / (2 * g) + u - logNull;
    return Math.exp(logv);
  };
  const lo = -15, hi = 25, steps = 8000, h = (hi - lo) / steps;
  let s = 0.5 * (f(lo) + f(hi));
  for (let i = 1; i < steps; i++) s += f(lo + i * h);
  return s * h;
}

const CATEGORIES = [
  [100, 'extrémní doklad pro H1'], [30, 'velmi silný doklad pro H1'], [10, 'silný doklad pro H1'],
  [3, 'středně silný doklad pro H1'], [1, 'slabý (anekdotický) doklad pro H1'],
  [1 / 3, 'slabý (anekdotický) doklad pro H0'], [1 / 10, 'středně silný doklad pro H0'],
  [1 / 30, 'silný doklad pro H0'], [1 / 100, 'velmi silný doklad pro H0'],
];

// Slovní interpretace podle Lee a Wagenmakers (2013), úprava Jeffreysovy stupnice.
export function interpretBF(bf10) {
  if (!Number.isFinite(bf10)) return 'nelze určit';
  for (const [limit, text] of CATEGORIES) if (bf10 >= limit) return text;
  return 'extrémní doklad pro H0';
}

export function bayesOneSample(values, mu0 = 0, opts) {
  const x = clean(values), n = x.length;
  if (n < 2) throw new Error('Bayesův t-test potřebuje alespoň 2 hodnoty.');
  const s = sd(x);
  if (!(s > 0)) throw new Error('Hodnoty mají nulový rozptyl, Bayesův faktor nelze spočítat.');
  const t = (mean(x) - mu0) / (s / Math.sqrt(n));
  const bf10 = jzsBayesFactor(t, n, n - 1, opts);
  return { t, df: n - 1, bf10, bf01: 1 / bf10, interpretation: interpretBF(bf10), delta: (mean(x) - mu0) / s };
}

export function bayesTwoSample(a, b, opts) {
  a = clean(a); b = clean(b);
  const n1 = a.length, n2 = b.length, df = n1 + n2 - 2;
  if (n1 < 2 || n2 < 2) throw new Error('Bayesův t-test potřebuje alespoň 2 hodnoty v každé skupině.');
  const sp = Math.sqrt(((n1 - 1) * sd(a) ** 2 + (n2 - 1) * sd(b) ** 2) / df);
  if (!(sp > 0)) throw new Error('Hodnoty mají nulový rozptyl, Bayesův faktor nelze spočítat.');
  const t = (mean(a) - mean(b)) / (sp * Math.sqrt(1 / n1 + 1 / n2));
  const bf10 = jzsBayesFactor(t, (n1 * n2) / (n1 + n2), df, opts);
  return { t, df, bf10, bf01: 1 / bf10, interpretation: interpretBF(bf10), delta: (mean(a) - mean(b)) / sp };
}
