import { clean } from './descriptive.js';

const Q_CRIT_05 = { 4: 0.829, 5: 0.710, 6: 0.625, 7: 0.568, 8: 0.526, 9: 0.493 };

export function dixonQ(values) {
  const x = clean(values).sort((a, b) => a - b), n = x.length;
  const crit = Q_CRIT_05[n];
  const range = x[n - 1] - x[0];
  if (!crit || !(range > 0)) return null;
  const qLow = (x[1] - x[0]) / range, qHigh = (x[n - 1] - x[n - 2]) / range;
  return {
    n, crit,
    low: { value: x[0], q: qLow, outlier: qLow >= crit },
    high: { value: x[n - 1], q: qHigh, outlier: qHigh >= crit },
  };
}
