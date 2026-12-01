import { clean } from './descriptive.js';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function signFlipTest(diffs, { maxExactN = 16, iterations = 20000, seed = 12345 } = {}) {
  const d = clean(diffs), n = d.length, eps = 1e-9;
  const obs = d.reduce((s, v) => s + v, 0);
  const nonZero = d.filter(v => v !== 0).length;
  let two = 0, one = 0, total;
  const check = t => {
    if (Math.abs(t) >= Math.abs(obs) - eps) two++;
    if (obs >= 0 ? t >= obs - eps : t <= obs + eps) one++;
  };
  if (n <= maxExactN) {
    total = 2 ** n;
    for (let mask = 0; mask < total; mask++) {
      let t = 0;
      for (let i = 0; i < n; i++) t += (mask >> i) & 1 ? d[i] : -d[i];
      check(t);
    }
    return { T: obs, n, nonZero, pTwoSided: two / total, pOneSided: one / total, exact: true, permutations: total };
  }
  const rnd = makeRng(seed);
  for (let it = 0; it < iterations; it++) {
    let t = 0;
    for (let i = 0; i < n; i++) t += rnd() < 0.5 ? d[i] : -d[i];
    check(t);
  }
  return { T: obs, n, nonZero, pTwoSided: (two + 1) / (iterations + 1), pOneSided: (one + 1) / (iterations + 1), exact: false, permutations: iterations };
}

export function permutationF(groups, { maxExact = 1500000, iterations = 20000, seed = 12345 } = {}) {
  const g = groups.map(clean), k = g.length, sizes = g.map(x => x.length);
  const all = g.flat(), N = all.length;
  const stat = lab => {
    const s = new Array(k).fill(0);
    for (let i = 0; i < N; i++) s[lab[i]] += all[i];
    let v = 0;
    for (let j = 0; j < k; j++) v += s[j] * s[j] / sizes[j];
    return v;
  };
  const labels = sizes.flatMap((n, j) => Array(n).fill(j));
  const obs = stat(labels), eps = 1e-9 * Math.max(1, Math.abs(obs));
  let combos = 1, left = N;
  for (const n of sizes) {
    for (let i = 1; i <= n; i++) combos = combos * (left - n + i) / i;
    left -= n;
  }
  let count = 0, total = 0;
  if (combos <= maxExact) {
    const lab = labels.slice();
    for (;;) {
      total++;
      if (stat(lab) >= obs - eps) count++;
      let i = N - 2;
      while (i >= 0 && lab[i] >= lab[i + 1]) i--;
      if (i < 0) break;
      let j = N - 1;
      while (lab[j] <= lab[i]) j--;
      [lab[i], lab[j]] = [lab[j], lab[i]];
      for (let a = i + 1, b = N - 1; a < b; a++, b--) [lab[a], lab[b]] = [lab[b], lab[a]];
    }
    return { p: count / total, exact: true, permutations: total };
  }
  const rnd = makeRng(seed), lab = labels.slice();
  for (let it = 0; it < iterations; it++) {
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [lab[i], lab[j]] = [lab[j], lab[i]]; }
    if (stat(lab) >= obs - eps) count++;
  }
  return { p: (count + 1) / (iterations + 1), exact: false, permutations: iterations };
}
