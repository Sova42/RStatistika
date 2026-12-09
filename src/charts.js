import { clean, quantile, mean, sd } from './stats/descriptive.js';
import { normQuantile } from './stats/extra.js';

const W = 480, H = 320, L = 56, R = 16, T = 30, B = 46;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = n => Number(n.toFixed(2));
const trunc = s => (String(s).length > 14 ? String(s).slice(0, 13) + '…' : String(s));
const COLORS = ['#1f6feb', '#d1242f', '#1a7f37', '#9a6700', '#8250df', '#bf3989'];

export function niceTicks(min, max, count = 5) {
  if (!(max > min)) { const d = Math.abs(min) || 1; min -= d / 2; max += d / 2; }
  const raw = (max - min) / count, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
  const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step;
  const ticks = [];
  // Násobek kroku místo sčítání: součet desetinných čísel by u nuly dal např. -5,55e-17.
  for (let i = 0; lo + i * step <= hi + step / 2; i++) {
    const v = Number((lo + i * step).toPrecision(12));
    ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  }
  return { ticks, lo: ticks[0], hi: ticks[ticks.length - 1] };
}

function frame(o, draw) {
  const pw = W - L - R, ph = H - T - B;
  const y = niceTicks(o.ymin, o.ymax), sy = v => T + ph - (v - y.lo) / (y.hi - y.lo) * ph;
  let sx, xAxis = '';
  if (o.cats) {
    const k = o.cats.length;
    sx = i => L + pw * (i + 0.5) / k;
    xAxis = o.cats.map((c, i) => `<text x="${f(sx(i))}" y="${H - B + 16}" text-anchor="middle" font-size="11">${esc(trunc(c))}</text>`).join('');
  } else {
    const x = niceTicks(o.xmin, o.xmax);
    sx = v => L + (v - x.lo) / (x.hi - x.lo) * pw;
    xAxis = x.ticks.map(t => `<line x1="${f(sx(t))}" x2="${f(sx(t))}" y1="${T}" y2="${T + ph}" stroke="#eee"/><text x="${f(sx(t))}" y="${H - B + 16}" text-anchor="middle" font-size="11">${t}</text>`).join('');
  }
  const yAxis = y.ticks.map(t => `<line x1="${L}" x2="${L + pw}" y1="${f(sy(t))}" y2="${f(sy(t))}" stroke="#eee"/><text x="${L - 6}" y="${f(sy(t)) + 4}" text-anchor="end" font-size="11">${t}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}" font-family="system-ui,sans-serif">` +
    `<rect width="${W}" height="${H}" fill="#fff"/>${yAxis}${xAxis}` +
    `<rect x="${L}" y="${T}" width="${pw}" height="${ph}" fill="none" stroke="#999"/>` +
    draw(sx, sy, pw / (o.cats ? o.cats.length : 1)) +
    `<text x="${W / 2}" y="16" text-anchor="middle" font-size="13" font-weight="bold">${esc(o.title)}</text>` +
    `<text x="${W / 2}" y="${H - 6}" text-anchor="middle" font-size="11">${esc(o.xlab || '')}</text>` +
    `<text transform="translate(12 ${T + ph / 2}) rotate(-90)" text-anchor="middle" font-size="11">${esc(o.ylab || '')}</text></svg>`;
}

const range = (arrs, pad = 0.06) => {
  const all = arrs.flat();
  const lo = Math.min(...all), hi = Math.max(...all), d = (hi - lo) || Math.abs(hi) || 1;
  return [lo - d * pad, hi + d * pad];
};

export function dotPlot(samples, { title = 'Všechna měření', ylab = 'hodnota' } = {}) {
  const data = samples.map(s => ({ name: s.name, v: clean(s.values) }));
  const [ymin, ymax] = range(data.map(d => d.v));
  return frame({ title, ylab, cats: data.map(d => d.name), ymin, ymax }, (sx, sy, slot) => data.map((d, i) => {
    const col = COLORS[i % COLORS.length], cx = sx(i);
    const dots = d.v.map((v, j) => `<circle cx="${f(cx + (((j * 37) % 11) - 5) / 5 * slot * 0.18)}" cy="${f(sy(v))}" r="4" fill="${col}" fill-opacity="0.75" stroke="#fff"/>`).join('');
    const m = mean(d.v), md = quantile(d.v, 0.5), hw = slot * 0.3;
    return dots + `<line x1="${f(cx - hw)}" x2="${f(cx + hw)}" y1="${f(sy(m))}" y2="${f(sy(m))}" stroke="#000" stroke-width="2"><title>průměr ${f(m)}</title></line>` +
      `<line x1="${f(cx - hw)}" x2="${f(cx + hw)}" y1="${f(sy(md))}" y2="${f(sy(md))}" stroke="#000" stroke-dasharray="4 3"><title>medián ${f(md)}</title></line>`;
  }).join(''));
}

export function boxPlot(samples, { title = 'Boxplot', ylab = 'hodnota' } = {}) {
  const data = samples.map(s => {
    const v = clean(s.values).sort((a, b) => a - b), q1 = quantile(v, 0.25), md = quantile(v, 0.5), q3 = quantile(v, 0.75), iqr = q3 - q1;
    const inside = v.filter(x => x >= q1 - 1.5 * iqr && x <= q3 + 1.5 * iqr);
    return { name: s.name, v, q1, md, q3, lo: Math.min(...inside), hi: Math.max(...inside), out: v.filter(x => x < q1 - 1.5 * iqr || x > q3 + 1.5 * iqr) };
  });
  const [ymin, ymax] = range(data.map(d => d.v));
  return frame({ title, ylab, cats: data.map(d => d.name), ymin, ymax }, (sx, sy, slot) => data.map((d, i) => {
    const col = COLORS[i % COLORS.length], cx = sx(i), hw = slot * 0.2;
    return `<line x1="${f(cx)}" x2="${f(cx)}" y1="${f(sy(d.lo))}" y2="${f(sy(d.hi))}" stroke="#333"/>` +
      `<line x1="${f(cx - hw / 2)}" x2="${f(cx + hw / 2)}" y1="${f(sy(d.lo))}" y2="${f(sy(d.lo))}" stroke="#333"/>` +
      `<line x1="${f(cx - hw / 2)}" x2="${f(cx + hw / 2)}" y1="${f(sy(d.hi))}" y2="${f(sy(d.hi))}" stroke="#333"/>` +
      `<rect class="box" x="${f(cx - hw)}" y="${f(sy(d.q3))}" width="${f(2 * hw)}" height="${f(Math.max(sy(d.q1) - sy(d.q3), 1))}" fill="${col}" fill-opacity="0.35" stroke="#333"/>` +
      `<line x1="${f(cx - hw)}" x2="${f(cx + hw)}" y1="${f(sy(d.md))}" y2="${f(sy(d.md))}" stroke="#000" stroke-width="2"/>` +
      d.out.map(x => `<circle class="outlier" cx="${f(cx)}" cy="${f(sy(x))}" r="3.5" fill="none" stroke="#d1242f"/>`).join('');
  }).join(''));
}

export function histogram(values, { name = '', bins } = {}) {
  const v = clean(values), n = v.length;
  const min = Math.min(...v), max = Math.max(...v), k = bins || Math.ceil(Math.log2(n)) + 1;
  const width = (max - min) / k || 1;
  const counts = new Array(k).fill(0);
  for (const x of v) counts[Math.min(k - 1, Math.floor((x - min) / width))]++;
  const s = n > 1 ? sd(v) : 0, m = mean(v);
  const pdf = x => n * width * Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
  const xmin = min - width * 0.5, xmax = max + width * 0.5;
  const curve = [];
  if (s > 0) for (let i = 0; i <= 60; i++) { const x = xmin + (xmax - xmin) * i / 60; curve.push([x, pdf(x)]); }
  const ymax = Math.max(...counts, ...curve.map(c => c[1]), 1);
  return frame({ title: `Histogram${name ? ': ' + name : ''}`, xlab: 'hodnota', ylab: 'četnost', xmin, xmax, ymin: 0, ymax: ymax * 1.05 }, (sx, sy) =>
    counts.map((c, i) => `<rect class="bar" data-count="${c}" x="${f(sx(min + i * width))}" y="${f(sy(c))}" width="${f(Math.max(sx(min + (i + 1) * width) - sx(min + i * width) - 1, 1))}" height="${f(sy(0) - sy(c))}" fill="#1f6feb" fill-opacity="0.6" stroke="#fff"/>`).join('') +
    (curve.length ? `<polyline fill="none" stroke="#d1242f" stroke-width="2" points="${curve.map(([x, y]) => `${f(sx(x))},${f(sy(y))}`).join(' ')}"/>` : ''));
}

export function qqPlot(values, { name = '' } = {}) {
  const y = clean(values).sort((a, b) => a - b), n = y.length;
  const z = y.map((_, i) => normQuantile((i + 1 - 0.375) / (n + 0.25)));
  const q1 = quantile(y, 0.25), q3 = quantile(y, 0.75), slope = (q3 - q1) / (normQuantile(0.75) - normQuantile(0.25)), icpt = q1 - slope * normQuantile(0.25);
  const [ymin, ymax] = range([y, [icpt + slope * z[0], icpt + slope * z[n - 1]]]);
  return frame({ title: `Q-Q graf${name ? ': ' + name : ''}`, xlab: 'teoretické kvantily N(0; 1)', ylab: 'seřazená data', xmin: z[0] - 0.2, xmax: z[n - 1] + 0.2, ymin, ymax }, (sx, sy) =>
    `<line x1="${f(sx(z[0]))}" y1="${f(sy(icpt + slope * z[0]))}" x2="${f(sx(z[n - 1]))}" y2="${f(sy(icpt + slope * z[n - 1]))}" stroke="#d1242f"/>` +
    y.map((v, i) => `<circle class="qq" cx="${f(sx(z[i]))}" cy="${f(sy(v))}" r="3.5" fill="#1f6feb" fill-opacity="0.75"/>`).join(''));
}

export function renderCharts(samples) {
  const usable = samples.filter(s => clean(s.values).length > 0);
  if (!usable.length) return '';
  const small = usable.some(s => clean(s.values).length < 10);
  const out = ['<h2>Grafy</h2>'];
  out.push(`<p><small>${small
    ? 'Při n &lt; 10 jsou zobrazena všechna měření (bodový graf) místo boxplotu a histogramu (MM_1.9). Plná čára = průměr, přerušovaná = medián.'
    : 'Bodový graf: plná čára = průměr, přerušovaná = medián. Histogram obsahuje křivku normálního rozdělení se stejným průměrem a rozptylem.'}</small></p>`);
  out.push(`<figure>${dotPlot(usable)}</figure>`);
  if (!small) {
    out.push(`<figure>${boxPlot(usable)}</figure>`);
    for (const s of usable.filter(x => x.normality !== false && clean(x.values).length >= 3).slice(0, 6)) {
      out.push(`<figure>${histogram(s.values, { name: s.name })}</figure><figure>${qqPlot(s.values, { name: s.name })}</figure>`);
    }
  }
  return out.join('\n');
}
