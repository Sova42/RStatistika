import test from 'node:test';
import assert from 'node:assert/strict';
import { niceTicks, dotPlot, boxPlot, histogram, qqPlot, renderCharts } from '../src/charts.js';
import { extractSamples } from '../src/samples.js';

const count = (s, re) => (s.match(re) || []).length;
const A = [7.1, 9.8, 6.4, 8.9, 10.5], B = [9.2, 11.6, 8.1, 12.4, 10.0, 9.9];
const big = Array.from({ length: 20 }, (_, i) => 10 + Math.sin(i * 1.7) * 2 + i * 0.1);

test('niceTicks: nula je přesně 0, ne zaokrouhlovací chyba', () => {
  for (const [a, b] of [[-1, 0.25], [-1.2, 0.4], [-0.3, 0.7], [-2.5, 1.5]]) {
    const t = niceTicks(a, b).ticks;
    assert.ok(t.includes(0), `${a}..${b}: ${t}`);
    assert.ok(t.every(v => v === 0 || Math.abs(v) > 1e-9), String(t));
  }
});

test('niceTicks: pekne hodnoty a pokryti rozsahu', () => {
  const t = niceTicks(0.3, 9.4);
  assert.deepEqual(t.ticks, [0, 2, 4, 6, 8, 10]);
  assert.ok(t.lo <= 0.3 && t.hi >= 9.4);
  assert.ok(niceTicks(5, 5).ticks.length >= 2);
});

test('dotPlot: kazde mereni je jeden bod', () => {
  const svg = dotPlot([{ name: 'A', values: A }, { name: 'B', values: B }]);
  assert.equal(count(svg, /<circle/g), A.length + B.length);
  assert.ok(svg.startsWith('<svg'));
});

test('boxPlot: odlehla hodnota je vykreslena zvlast', () => {
  const svg = boxPlot([{ name: 'X', values: [1, 2, 3, 4, 5, 100] }]);
  assert.equal(count(svg, /class="outlier"/g), 1);
  assert.equal(count(svg, /class="box"/g), 1);
});

test('histogram: soucet cetnosti = n', () => {
  const svg = histogram(big, { name: 'x' });
  const sum = [...svg.matchAll(/data-count="(\d+)"/g)].reduce((s, m) => s + Number(m[1]), 0);
  assert.equal(sum, big.length);
  assert.ok(svg.includes('<polyline'));
});

test('histogram: konstantni data nespadnou', () => {
  const svg = histogram([3, 3, 3, 3]);
  assert.equal([...svg.matchAll(/data-count="(\d+)"/g)].reduce((s, m) => s + Number(m[1]), 0), 4);
});

test('qqPlot: n bodu a referencni primka', () => {
  const svg = qqPlot(big);
  assert.equal(count(svg, /class="qq"/g), big.length);
});

test('renderCharts: n < 10 jen bodovy graf, n >= 10 plna sada', () => {
  const small = renderCharts([{ name: 'A', values: A }, { name: 'B', values: B }]);
  assert.equal(count(small, /<svg/g), 1);
  assert.ok(small.includes('MM_1.9'));
  const large = renderCharts([{ name: 'A', values: big }, { name: 'B', values: big.map(v => v + 1) }]);
  assert.equal(count(large, /<svg/g), 2 + 2 * 2);
  assert.equal(renderCharts([]), '');
});

test('renderCharts: HTML v nazvech je escapovane', () => {
  const html = renderCharts([{ name: '<b>&', values: A }]);
  assert.ok(!html.includes('<b>') && html.includes('&lt;b&gt;&amp;'));
});

const ds = { columns: [
  { name: 'g', type: 'categorical', values: ['A', 'A', 'B', 'B', '', 'B'] },
  { name: 'x', type: 'numeric', values: [1, 2, 3, 4, 5, NaN] },
  { name: 'y', type: 'numeric', values: [2, 4, 3, 8, 1, 9] },
] };

test('extractSamples: skupiny a pary', () => {
  const two = extractSamples(ds, { goal: 'two', valueCol: 'x', groupCol: 'g' });
  assert.deepEqual(two.map(s => [s.name, s.values]), [['A', [1, 2]], ['B', [3, 4]]]);
  const p = extractSamples(ds, { goal: 'paired', valueCol: 'x', col2: 'y' });
  assert.deepEqual(p[2].values, [-1, -2, 0, -4, 4]);
  assert.equal(p[0].normality, false);
  assert.deepEqual(extractSamples(ds, { goal: 'describe' }), []);
});
