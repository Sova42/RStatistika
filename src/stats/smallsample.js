import { mean, clean } from './descriptive.js';

export function permutationTest(a, b, { maxExact = 200000, iterations = 20000, seed = 12345 } = {}) {
  a = clean(a); b = clean(b);
  const all = [...a, ...b], n = all.length, k = a.length;
  const total = all.reduce((s, v) => s + v, 0);
  const obs = Math.abs(mean(a) - mean(b)), eps = 1e-12;
  let count = 0, tests = 0;
  const stat = sumA => Math.abs(sumA / k - (total - sumA) / (n - k));
  let combos = 1;
  for (let i = 1; i <= k; i++) combos = combos * (n - k + i) / i;
  if (combos <= maxExact) {
    const idx = Array.from({ length: k }, (_, i) => i);
    for (;;) {
      tests++;
      if (stat(idx.reduce((s, i) => s + all[i], 0)) >= obs - eps) count++;
      let i = k - 1;
      while (i >= 0 && idx[i] === n - k + i) i--;
      if (i < 0) break;
      idx[i]++;
      for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
    }
    return { p: count / tests, exact: true, permutations: tests };
  }
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const pool = all.slice();
  for (let it = 0; it < iterations; it++) {
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    if (stat(pool.slice(0, k).reduce((q, v) => q + v, 0)) >= obs - eps) count++;
  }
  return { p: (count + 1) / (iterations + 1), exact: false, permutations: iterations };
}
