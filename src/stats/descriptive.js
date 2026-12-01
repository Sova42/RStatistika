export const mean = x => x.reduce((a, b) => a + b, 0) / x.length;
export const variance = x => { const m = mean(x); return x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1); };
export const sd = x => Math.sqrt(variance(x));
export const median = x => { const s = [...x].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
