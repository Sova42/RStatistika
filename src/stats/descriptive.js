export const clean = x => x.filter(Number.isFinite);
export const sum = x => x.reduce((a, b) => a + b, 0);
export const mean = x => sum(x) / x.length;
export const variance = x => { const m = mean(x); return sum(x.map(v => (v - m) ** 2)) / (x.length - 1); };
export const sd = x => Math.sqrt(variance(x));

export function quantile(x, p) {
  const s = [...x].sort((a, b) => a - b);
  const h = (s.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
  return s[lo] + (h - lo) * (s[hi] - s[lo]);
}
export const median = x => quantile(x, 0.5);

export function summary(values) {
  const x = clean(values);
  if (!x.length) return { n: 0, missing: values.length };
  return {
    n: x.length, missing: values.length - x.length,
    mean: mean(x), sd: x.length > 1 ? sd(x) : NaN,
    min: Math.min(...x), q1: quantile(x, 0.25), median: median(x),
    q3: quantile(x, 0.75), max: Math.max(...x),
  };
}
