import { summary, mean, sd, median } from './stats/descriptive.js';
import { welchT, pairedT, mannWhitney, oneWayAnova } from './stats/tests.js';
import { shapiroWilk, levene, kruskalWallis } from './stats/assumptions.js';
import { permutationTest } from './stats/smallsample.js';
import { signFlipTest, permutationF } from './stats/exact.js';
import { dixonQ } from './stats/outliers.js';
import { tukeyHSD, gamesHowell, welchAnova, pairwisePermutation, twoWayPostHoc } from './stats/posthoc.js';
import { dunnTest, holm } from './stats/dunn.js';
import { studentT, brownForsytheAnova, wilcoxonSignedRank } from './stats/variants.js';
import { oneSampleT, rmAnova, rmResiduals, friedmanTest, permutationRM, twoWayAnova } from './stats/models.js';
import { assessMethods, methodIds } from './methods.js';
import { bootstrapMean, bootstrapDiff } from './stats/resampling.js';
import { bayesOneSample, bayesTwoSample } from './stats/bayes.js';
import { contingency, chi2Independence, fisherExact, adjustedResiduals } from './stats/categorical.js';
import { balancedCrossed } from './structure.js';

export const GOALS = {
  describe: 'Popis dat',
  one: 'Jednovýběrový test (proti referenční hodnotě)',
  two: 'Porovnání dvou nezávislých skupin',
  paired: 'Párové srovnání (před/po)',
  multi: 'Porovnání tří a více skupin',
  repeated: 'Opakovaná měření (3 a více měření téhož subjektu)',
  twoway: 'Dvoufaktorové srovnání (dva faktory)',
  cat: 'Souvislost dvou kategoriálních proměnných (kontingenční tabulka)',
};

const SMALL_N = 10;
const fp = p => (p < 0.0001 ? '< 0,0001' : p.toLocaleString('cs-CZ', { maximumFractionDigits: 4 }));

function column(ds, name) {
  if (name === undefined || name === null || name === '') throw new Error('Není vybrán sloupec: soubor pro tento cíl nemá vhodný sloupec.');
  const c = ds.columns.find(x => x.name === name);
  if (!c) throw new Error(`Sloupec "${name}" neexistuje.`);
  return c;
}

function splitByGroup(ds, valueCol, groupCol) {
  const v = column(ds, valueCol), g = column(ds, groupCol);
  if (v.type !== 'numeric') throw new Error(`Sloupec "${valueCol}" musí být číselný.`);
  const map = new Map();
  v.values.forEach((val, i) => {
    const key = String(g.values[i] ?? '').trim();
    if (key === '' || !Number.isFinite(val)) return;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(val);
  });
  return [...map].map(([name, values]) => ({ name, values }));
}

function loadPairs(ds, design) {
  const a = column(ds, design.valueCol), b = column(ds, design.col2);
  if (a.type !== 'numeric' || b.type !== 'numeric') throw new Error('Oba sloupce pro párové srovnání musí být číselné.');
  const pairs = a.values.map((v, i) => [v, b.values[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pairs.length < 2) throw new Error('Pro párové srovnání jsou potřeba alespoň 2 úplné páry.');
  return { a, b, xs: pairs.map(p => p[0]), ys: pairs.map(p => p[1]), diffs: pairs.map(p => p[0] - p[1]) };
}

function loadGroups(ds, design) {
  if (design.groupCol === design.valueCol) throw new Error('Sloupec s hodnotami a sloupec se značkou skupiny musí být dva různé sloupce.');
  const samples = splitByGroup(ds, design.valueCol, design.groupCol);
  const k = samples.length;
  const single = samples.filter(s => s.values.length < 2);
  if (k >= 2 && single.length === k) {
    const wide = ds.columns.filter(c => c.type === 'numeric' && c.name !== design.groupCol).length >= 2;
    throw new Error(`Sloupec „${design.groupCol}“ není značka skupiny: každá jeho hodnota se v souboru vyskytuje jen jednou (${k}×), takže každá „skupina“ má jediné měření. `
      + (wide
        ? `Soubor má skupiny pravděpodobně ve sloupcích (např. „${design.valueCol}“ a další číselné sloupce). Měří-li se v každém řádku tentýž subjekt ve všech sloupcích, zvolte cíl „${GOALS.repeated}“ (u dvou sloupců „${GOALS.paired}“).`
        : 'Zvolte sloupec, jehož hodnoty se opakují (např. název skupiny).'));
  }
  if (design.goal === 'two' && k !== 2) throw new Error(`Pro dvě skupiny musí mít sloupec „${design.groupCol}“ právě 2 různé hodnoty (nalezeno ${k}).${k > 2 ? ` Pro ${k} ${k < 5 ? 'skupiny' : 'skupin'} zvolte cíl „${GOALS.multi}“.` : ''}`);
  if (design.goal === 'multi' && k < 3) throw new Error(`Pro srovnání více skupin musí mít sloupec „${design.groupCol}“ alespoň 3 různé hodnoty (nalezeno ${k}).${k === 2 ? ` Pro 2 skupiny zvolte cíl „${GOALS.two}“.` : ''}`);
  if (single.length) throw new Error(`Každá skupina musí mít alespoň 2 měření; jen 1 měření má: ${single.map(s => `„${s.name}“`).join(', ')}.`);
  return samples;
}

// Sloupec, jehož hodnota (např. pacient) se opakuje napříč skupinami, nejvýš jednou v každé: tíž subjekti
// byli změřeni ve více skupinách, takže skupiny nejsou nezávislé.
function sharedSubjects(ds, design) {
  const g = column(ds, design.groupCol), v = column(ds, design.valueCol);
  for (const c of ds.columns) {
    if (c.name === design.groupCol || c.name === design.valueCol) continue;
    const seen = new Map();
    let ok = true;
    c.values.forEach((x, i) => {
      const key = String(x ?? '').trim(), grp = String(g.values[i] ?? '').trim();
      if (!ok || key === '' || key === 'NaN' || grp === '' || !Number.isFinite(v.values[i])) return;
      if (!seen.has(key)) seen.set(key, new Set());
      if (seen.get(key).has(grp)) ok = false;
      seen.get(key).add(grp);
    });
    if (ok && seen.size >= 3 && [...seen.values()].every(set => set.size >= 2)) return c.name;
  }
  return null;
}

function loadOne(ds, design) {
  const col = column(ds, design.valueCol);
  if (col.type !== 'numeric') throw new Error(`Sloupec "${design.valueCol}" musí být číselný.`);
  const raw = design.mu0;
  const mu0 = typeof raw === 'string' ? Number(raw.trim().replace(',', '.')) : Number(raw);
  if (raw === undefined || raw === null || raw === '' || !Number.isFinite(mu0)) throw new Error('Zadejte referenční hodnotu μ0 jako číslo.');
  const xs = col.values.filter(Number.isFinite);
  if (xs.length < 2) throw new Error('Pro jednovýběrový test jsou potřeba alespoň 2 hodnoty.');
  return { col, xs, mu0, diffs: xs.map(v => v - mu0) };
}

function loadRepeated(ds, design) {
  const names = Array.isArray(design.cols) ? design.cols : [];
  if (new Set(names).size !== names.length) throw new Error('Každý sloupec s měřením vyberte jen jednou.');
  if (names.length < 3) throw new Error('Pro opakovaná měření vyberte alespoň 3 sloupce (u dvou měření použijte párové srovnání).');
  const cols = names.map(n => column(ds, n));
  if (cols.some(c => c.type !== 'numeric')) throw new Error('Všechny sloupce s opakovanými měřeními musí být číselné.');
  const rows = [];
  for (let i = 0; i < cols[0].values.length; i++) {
    const r = cols.map(c => c.values[i]);
    if (r.every(Number.isFinite)) rows.push(r);
  }
  if (rows.length < 3) throw new Error('Pro opakovaná měření jsou potřeba alespoň 3 osoby s úplnými daty ve všech vybraných sloupcích.');
  return { names, rows };
}

function loadTwoWay(ds, design) {
  const v = column(ds, design.valueCol), fa = column(ds, design.factorA), fb = column(ds, design.factorB);
  if (v.type !== 'numeric') throw new Error(`Sloupec "${design.valueCol}" musí být číselný.`);
  if (new Set([design.valueCol, design.factorA, design.factorB]).size < 3) throw new Error('Hodnoty, faktor A a faktor B musí být tři různé sloupce.');
  const y = [], a = [], b = [];
  v.values.forEach((val, i) => {
    const ka = String(fa.values[i] ?? '').trim(), kb = String(fb.values[i] ?? '').trim();
    if (!Number.isFinite(val) || ka === '' || kb === '') return;
    y.push(val); a.push(ka); b.push(kb);
  });
  const la = [...new Set(a)], lb = [...new Set(b)];
  if (la.length < 2 || lb.length < 2) throw new Error('Každý faktor musí mít alespoň 2 úrovně.');
  const seen = new Set(a.map((x, i) => `${x}\u0000${b[i]}`));
  for (const x of la) for (const z of lb) {
    if (!seen.has(`${x}\u0000${z}`)) throw new Error(`Chybí měření pro kombinaci "${x}" × "${z}": dvoufaktorová ANOVA vyžaduje měření v každé kombinaci úrovní.`);
  }
  const counts = new Map();
  a.forEach((x, i) => { const k = `${x}\u0000${b[i]}`; counts.set(k, (counts.get(k) || 0) + 1); });
  const minCell = Math.min(...counts.values());
  if (y.length <= la.length + lb.length - 1) throw new Error('Nedostatek měření pro odhad dvoufaktorového modelu.');
  return { y, a, b, la, lb, minCell, replicated: minCell >= 2 };
}

function loadCat(ds, design) {
  const a = column(ds, design.factorA), b = column(ds, design.factorB);
  if (design.factorA === design.factorB) throw new Error('Řádková a sloupcová proměnná musí být dva různé sloupce.');
  for (const c of [a, b]) {
    const vals = c.values.map(x => String(x ?? '').trim()).filter(x => x !== '' && x !== 'NaN');
    const levels = new Set(vals).size;
    if (vals.length && levels === vals.length) throw new Error(`Sloupec „${c.name}“ má každou hodnotu jen jednou (např. označení osoby): nejsou to kategorie. Zvolte sloupec, jehož hodnoty se opakují.`);
    if (c.type === 'numeric' && levels > vals.length / 2) throw new Error(`Sloupec „${c.name}“ obsahuje měřené hodnoty, ne kategorie. Pro kontingenční tabulku zvolte sloupce se značkami (např. typ korekce, ano/ne).`);
  }
  const t = contingency(a.values, b.values);
  if (t.rows.length >= 2 && t.cols.length >= 2 && balancedCrossed(a.values, b.values)) {
    throw new Error(`Každá kombinace „${a.name}“ × „${b.name}“ se v datech vyskytuje stejně často (${t.table[0][0]}×): jde o plán pokusu (faktory), ne o pozorované kategorie, a souvislost nelze posoudit. Měřené hodnoty v takovém plánu vyhodnotíte cílem „${GOALS.twoway}“.`);
  }
  if (t.rows.length < 2 || t.cols.length < 2) throw new Error('Každá proměnná musí mít alespoň 2 různé hodnoty (kategorie).');
  if (t.rows.length > 20 || t.cols.length > 20) throw new Error('Proměnná má více než 20 kategorií: zvolte sloupec se značkami skupin, ne s měřenými hodnotami.');
  const chi = chi2Independence(t.table);
  return { ...t, chi, is2x2: t.rows.length === 2 && t.cols.length === 2 };
}

const BF_NOTE = 'Bayesův faktor BF10 udává, kolikrát lépe data vysvětluje hypotéza o rozdílu (H1) než hypotéza o shodě (H0). Hodnota nad 3 je středně silný doklad pro H1, pod 1/3 pro H0, mezi nimi data nerozhodují. Apriorní rozdělení velikosti efektu: Cauchy, r = 0,707 (JZS, Rouder et al. 2009).';

function bayesResult(report, name, r, n, extra = {}) {
  report.recommendation = { method: name, reason: 'Bayesovský přístup: místo p-hodnoty porovnává, jak dobře data vysvětluje rozdíl a shoda. Funguje i u malých vzorků a umí doložit i shodu (BF01).' };
  report.result = { method: name, statistic: { t: r.t, df: r.df }, bf10: r.bf10, bf01: r.bf01, interpretation: r.interpretation, n, effect: { delta: r.delta }, ...extra };
  report.summary = `BF10 = ${r.bf10.toLocaleString('cs-CZ', { maximumFractionDigits: 3 })}: ${r.interpretation}.`;
  report.notes.push(BF_NOTE);
}

function bootResult(report, name, r, extra = {}) {
  report.recommendation = { method: name, reason: 'Bootstrap odhaduje rozdělení průměru opakovaným převzorkováním dat (10 000×) bez předpokladu normality. Výsledek je náhodný; pevný seed zajišťuje opakovatelnost.' };
  report.result = { method: name, p: r.p, bootstrap: r.B, ci: { lo: r.lo, hi: r.hi, level: r.level, label: extra.ciLabel || 'průměr' }, ...extra.result };
}

function checkOutliers(samples, report) {
  for (const s of samples) {
    const q = dixonQ(s.values);
    if (!q) continue;
    for (const side of [q.low, q.high]) {
      if (side.outlier) {
        report.warnings.push(`Skupina "${s.name}": hodnota ${side.value} je podle Dean-Dixonova Q-testu podezřelá (Q = ${side.q.toFixed(3)} ≥ ${q.crit}). Vyřazujte ji jen při prokazatelné technické chybě a test neaplikujte opakovaně na tentýž soubor.`);
      }
    }
  }
}

function shapiroRows(samples) {
  return samples.map(s => {
    try { return { name: s.name, ...shapiroWilk(s.values) }; } catch (e) { return { name: s.name, error: e.message }; }
  });
}

const normalFrom = (rows, alpha) => rows.every(r => r.p !== undefined && r.p >= alpha);

function checkNormality(samples, small, alpha, report, label = 'Test normality', failText = 'Shapiro-Wilk: normalita zamítnuta nebo ji nelze ověřit, zvolena neparametrická alternativa.') {
  if (small) {
    report.checks.push({ name: label, status: 'skipped', text: 'Vynecháno: při n < 10 má Shapiro-Wilkův test velmi nízkou sílu a vysoké p-hodnoty by neprokazovaly normalitu, jen nedostatek dat (MM_1.9).' });
    return null;
  }
  const rows = shapiroRows(samples);
  const ok = normalFrom(rows, alpha);
  report.checks.push({
    name: label, status: ok ? 'pass' : 'fail', rows,
    text: ok ? 'Shapiro-Wilk: normalita nebyla zamítnuta.' : failText,
  });
  return ok;
}

function groupsTable(samples) {
  return samples.map(s => ({ name: s.name, ...summary(s.values) }));
}

function leveneCheck(lev, small, alpha) {
  return { name: 'Shoda rozptylů (Levene)', status: small ? 'info' : lev.p >= alpha ? 'pass' : 'fail', text: `F(${lev.df1}; ${lev.df2}) = ${lev.F.toFixed(3)}, p = ${lev.p.toFixed(4)}${small ? ' (při malém n má test nízkou sílu, vysoké p shodu neprokazuje)' : ''}` };
}

function pickMethod(design, goal, assess) {
  if (design.method === undefined || design.method === null || design.method === '') return assess.auto;
  if (!methodIds(goal).includes(design.method)) throw new Error(`Metoda "${design.method}" není pro zvolený cíl analýzy dostupná.`);
  return design.method;
}

function annotateChoice(report, assess, method) {
  const chosen = assess.options.find(o => o.id === method);
  const rec = assess.options.find(o => o.recommended);
  const byUser = method !== assess.auto;
  report.methodChoice = { chosen: chosen.label, recommended: rec.label, byUser };
  if (byUser) {
    report.recommendation.reason = `Metodu zvolil uživatel. Doporučená metoda byla: ${rec.label}.`;
    if (chosen.note) report.warnings.push(`Zvolená metoda: ${chosen.note}`);
  }
}

function residualSample(values) {
  return [{ name: 'rezidua', values }];
}

export function suggestMethods(ds, design) {
  const alpha = design.alpha ?? 0.05;
  if (design.goal === 'one') {
    const { xs, diffs } = loadOne(ds, design);
    const small = xs.length < SMALL_N;
    const normal = small ? null : normalFrom(shapiroRows([{ name: 'hodnoty', values: xs }]), alpha);
    return assessMethods('one', { small, normal, alpha, n: xs.length, nonZero: diffs.filter(d => d !== 0).length });
  }
  if (design.goal === 'paired') {
    const { diffs } = loadPairs(ds, design);
    const small = diffs.length < SMALL_N;
    const normal = small ? null : normalFrom(shapiroRows([{ name: 'rozdíly', values: diffs }]), alpha);
    return assessMethods('paired', { small, normal, alpha, n: diffs.length, nonZero: diffs.filter(d => d !== 0).length });
  }
  if (design.goal === 'cat') {
    const t = loadCat(ds, design);
    return assessMethods('cat', { alpha, is2x2: t.is2x2, minExpected: t.chi.minExpected, shareBelow5: t.chi.shareBelow5, small: t.n < 10 });
  }
  if (design.goal === 'repeated') {
    const { rows } = loadRepeated(ds, design);
    const small = rows.length < SMALL_N;
    const normal = small ? null : normalFrom(shapiroRows(residualSample(rmResiduals(rows))), alpha);
    return assessMethods('repeated', { small, normal, alpha });
  }
  if (design.goal === 'twoway') {
    const m = loadTwoWay(ds, design);
    const small = m.y.length < SMALL_N;
    let normal = null;
    if (!small && m.replicated) {
      normal = normalFrom(shapiroRows(residualSample(twoWayAnova(m.y, m.a, m.b).residuals)), alpha);
    } else if (!small) {
      normal = normalFrom(shapiroRows(residualSample(twoWayAnova(m.y, m.a, m.b, { interaction: false }).residuals)), alpha);
    }
    return assessMethods('twoway', { small, normal, alpha, replicated: m.replicated });
  }
  if (design.goal === 'two' || design.goal === 'multi') {
    const samples = loadGroups(ds, design);
    const vals = samples.map(s => s.values);
    const small = Math.min(...vals.map(v => v.length)) < SMALL_N;
    const ctx = { small, normal: small ? null : normalFrom(shapiroRows(samples), alpha), alpha, levP: levene(vals).p, n: Math.min(...vals.map(v => v.length)) };
    if (design.goal === 'multi') ctx.balanced = vals.every(v => v.length === vals[0].length);
    return assessMethods(design.goal, ctx);
  }
  return { auto: null, options: [] };
}

function diffBased(report, method, diffs, small, labels) {
  const n = diffs.length;
  const effect = { meanDiff: mean(diffs), dz: sd(diffs) > 0 ? mean(diffs) / sd(diffs) : NaN };
  if (method === labels.permId) {
    const r = signFlipTest(diffs);
    report.recommendation = { method: labels.perm, reason: small ? 'Malý počet hodnot (n < 10): exaktní test bez předpokladu normality (MM_1.9).' : 'Normalita zamítnuta: neparametrická alternativa t-testu.' };
    report.result = { method: labels.perm, p: r.pTwoSided, pOneSided: r.pOneSided, exact: r.exact, permutations: r.permutations, n, nonZero: r.nonZero, effect };
    if (r.nonZero < 6) report.warnings.push(`Nenulových hodnot je ${r.nonZero}: při méně než 6 nelze oboustranně dosáhnout p < 0,05 ani u exaktního testu (nejnižší možné p = ${(2 / 2 ** r.nonZero).toFixed(4)}).`);
  } else if (method === labels.bootId) {
    const r = labels.boot();
    bootResult(report, labels.bootName, r, { ciLabel: labels.ciLabel, result: { n, effect } });
    if (n < 8) report.warnings.push('Při n < 8 je bootstrap nespolehlivý: převzorkování malého souboru nepokryje skutečnou variabilitu (MM_1.9).');
  } else if (method === labels.bayesId) {
    bayesResult(report, labels.bayesName, bayesOneSample(diffs, 0), n);
  } else if (method === labels.wilId) {
    const r = wilcoxonSignedRank(diffs);
    report.recommendation = { method: labels.wil, reason: 'Neparametrický test založený na pořadí absolutních odchylek; předpokládá souměrné rozdělení.' };
    report.result = {
      method: r.exact ? `${labels.wil} (přesný)` : `${labels.wil} (asymptotický)`,
      statistic: { T: r.T, n: r.n }, p: r.p, n, effect,
      ...(r.exact ? { exact: true, permutations: 2 ** r.n } : {}),
    };
    if (r.n < 6) report.warnings.push(`Nenulových odchylek je ${r.n}: při méně než 6 nelze oboustranně dosáhnout p < 0,05.`);
  } else {
    const r = labels.t(diffs);
    report.recommendation = { method: labels.tName, reason: 'Normalita nebyla zamítnuta, n ≥ 10.' };
    report.result = { method: labels.tName, statistic: { t: r.t, df: r.df }, p: r.p, n, effect };
  }
}

function twoWayPostHocs(m, model, sig, withInter, design, alpha) {
  const isSig = term => sig.some(s => s.term === term && s.significant);
  const name = { A: design.factorA, B: design.factorB };
  const lv = { A: model.levelsA, B: model.levelsB };
  if (withInter && isSig('AB')) {
    const [f, o] = lv.A.length >= lv.B.length ? ['A', 'B'] : ['B', 'A'];
    return [{
      ...twoWayPostHoc(m.y, m.a, m.b, { factor: f, interaction: true, simple: true, alpha }),
      title: `Post-hoc srovnání: ${name[f]} zvlášť v každé úrovni „${name[o]}“ (Tukey HSD, jednoduché efekty)`, sliceLabel: name[o],
      reason: `Interakce je významná, proto se úrovně faktoru „${name[f]}“ srovnávají zvlášť v každé úrovni faktoru „${name[o]}“ (jednoduché efekty). Rozptyl se odhaduje z reziduí celého modelu, Tukeyho korekce platí pro srovnání v rámci jedné úrovně „${name[o]}“. Opačný směr srovnání získáte záměnou faktorů A a B v kroku 2. Dvojice A vs. B: rozdíl = A − B.`,
    }];
  }
  // Bez opakování v buňkách jde obvykle o blokový návrh (každý pacient × každý tonometr jednou): faktor s více
  // úrovněmi je blok (subjekty), jehož úrovně se neporovnávají.
  const block = !m.replicated && lv.A.length !== lv.B.length ? (lv.A.length > lv.B.length ? 'A' : 'B') : null;
  return ['A', 'B'].filter(f => isSig(f) && lv[f].length >= 3 && f !== block).map(f => ({
    ...twoWayPostHoc(m.y, m.a, m.b, { factor: f, interaction: withInter, alpha }),
    title: `Post-hoc srovnání: ${name[f]} (Tukey HSD)`,
    reason: `Hlavní efekt „${name[f]}“ je významný: Tukey-Kramerův test porovná všechny dvojice úrovní pomocí odhadnutých marginálních průměrů (průměr přes úrovně druhého faktoru, u nevyváženého návrhu se liší od prostých průměrů) a rozptylu z reziduí modelu. Předpokládá přibližnou normalitu reziduí a shodu rozptylů. Dvojice A vs. B: rozdíl = A − B.`,
  }));
}

function rmPostHoc(names, rows, method, alpha) {
  const k = names.length, list = [];
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
    const d = rows.map(r => r[i] - r[j]);
    let p, diff;
    if (method === 'friedman') { p = wilcoxonSignedRank(d).p; diff = median(d); }
    else if (method === 'permRM') { p = signFlipTest(d).pTwoSided; diff = mean(d); }
    else { p = pairedT(rows.map(r => r[i]), rows.map(r => r[j])).p; diff = mean(d); }
    list.push({ a: names[i], b: names[j], diff, pRaw: Number.isFinite(p) ? p : 1 });
  }
  const adj = holm(list.map(x => x.pRaw));
  list.forEach((x, i) => { x.p = adj[i]; });
  const byRank = method === 'friedman';
  const name = byRank ? 'Párové Wilcoxonovy testy (Holmova korekce)' : method === 'permRM' ? 'Párové permutační testy (Holmova korekce)' : 'Párové t-testy (Holmova korekce)';
  return {
    method: name, rows: list, alpha, diffLabel: byRank ? 'medián rozdílů' : 'průměr rozdílů', pLabel: 'p (Holm)',
    reason: 'Po významném celkovém testu se porovnávají všechny dvojice měření téhož souboru, p-hodnoty jsou upraveny Holmovou korekcí vícenásobného srovnání. Dvojice A vs. B: rozdíl = A − B.',
  };
}

export function analyze(ds, design) {
  const alpha = design.alpha ?? 0.05;
  const report = { goal: design.goal, goalLabel: GOALS[design.goal], alpha, groups: [], checks: [], warnings: [], notes: [], recommendation: null, result: null };

  if (design.goal === 'describe') {
    report.groups = ds.columns.filter(c => c.type === 'numeric').map(c => ({ name: c.name, ...summary(c.values) }));
    report.notes.push('Vyberte cíl analýzy, pokud chcete porovnávat skupiny.');
    return report;
  }

  if (design.goal === 'one') {
    const { col, xs, mu0, diffs } = loadOne(ds, design);
    const n = xs.length, small = n < SMALL_N;
    report.groups = groupsTable([{ name: col.name, values: xs }]);
    report.notes.push(`Testuje se, zda se soubor "${col.name}" liší od referenční hodnoty μ0 = ${mu0.toLocaleString('cs-CZ')}.`);
    checkOutliers([{ name: col.name, values: xs }], report);
    const normal = checkNormality([{ name: col.name, values: xs }], small, alpha, report);
    const assess = assessMethods('one', { small, normal, alpha, nonZero: diffs.filter(d => d !== 0).length });
    const method = pickMethod(design, 'one', assess);
    diffBased(report, method, diffs, small, {
      permId: 'perm1', perm: 'Jednovýběrový permutační test (změny znaménka)',
      wilId: 'wilcoxon1', wil: 'Jednovýběrový Wilcoxonův test',
      tName: 'Jednovýběrový t-test', t: () => oneSampleT(xs, mu0),
      bootId: 'boot1', bootName: 'Bootstrap průměru', boot: () => bootstrapMean(xs, mu0, { alpha }), ciLabel: 'průměr',
      bayesId: 'bayes1', bayesName: 'Bayesův jednovýběrový t-test',
    });
    annotateChoice(report, assess, method);
    report.notes.push('Při n < 10 zobrazte všechna měření (bodový graf) a uveďte medián, rozpětí a přesnou p-hodnotu.');
    return finish(report, small);
  }

  if (design.goal === 'paired') {
    const { a, b, xs, ys, diffs } = loadPairs(ds, design);
    const n = diffs.length, small = n < SMALL_N;
    report.groups = groupsTable([{ name: a.name, values: xs }, { name: b.name, values: ys }, { name: `rozdíl (${a.name} - ${b.name})`, values: diffs }]);
    checkOutliers([{ name: `rozdíl`, values: diffs }], report);
    const normal = checkNormality([{ name: 'rozdíly', values: diffs }], small, alpha, report);
    const assess = assessMethods('paired', { small, normal, alpha, nonZero: diffs.filter(d => d !== 0).length });
    const method = pickMethod(design, 'paired', assess);
    diffBased(report, method, diffs, small, {
      permId: 'permpaired', perm: 'Párový permutační test (náhodné změny znaménka rozdílů)',
      wilId: 'wilcoxon', wil: 'Wilcoxonův párový test znaménkových pořadí',
      tName: 'Párový t-test', t: () => pairedT(xs, ys),
      bootId: 'bootpaired', bootName: 'Bootstrap průměru rozdílů', boot: () => bootstrapMean(diffs, 0, { alpha }), ciLabel: 'průměr rozdílů',
      bayesId: 'bayespaired', bayesName: 'Bayesův párový t-test',
    });
    annotateChoice(report, assess, method);
    report.notes.push('Při n < 10 zobrazte všechna měření (bodový graf) a uveďte medián, rozpětí a přesnou p-hodnotu.');
    return finish(report, small);
  }

  if (design.goal === 'repeated') {
    const { names, rows } = loadRepeated(ds, design);
    const n = rows.length, k = names.length, small = n < SMALL_N;
    report.groups = groupsTable(names.map((nm, j) => ({ name: nm, values: rows.map(r => r[j]) })));
    checkOutliers(names.map((nm, j) => ({ name: nm, values: rows.map(r => r[j]) })), report);
    const normal = checkNormality(residualSample(rmResiduals(rows)), small, alpha, report, 'Test normality (rezidua)');
    const rm = rmAnova(rows);
    report.checks.push({ name: 'Sféricita (Greenhouse-Geisser ε)', status: 'info', text: `ε = ${rm.epsilon.toFixed(3)} (1 = sféricita splněna; čím nižší hodnota, tím víc se snižují stupně volnosti v korigovaném testu).` });
    const assess = assessMethods('repeated', { small, normal, alpha });
    const method = pickMethod(design, 'repeated', assess);
    const effect = { eta2p: rm.eta2p };
    if (method === 'permRM') {
      const r = permutationRM(rows);
      report.recommendation = { method: 'ANOVA - opakovaná měření (permutační)', reason: 'Malý počet osob (n < 10): přesná p-hodnota z přeskupení hodnot uvnitř každé osoby, bez předpokladu normality a sféricity.' };
      report.result = { method: 'Permutační test pro opakovaná měření', p: r.p, exact: r.exact, permutations: r.permutations, n, effect, reference: { method: 'RM-ANOVA bez korekce', F: rm.F, df1: rm.df1, df2: rm.df2, p: rm.p } };
    } else if (method === 'friedman') {
      const r = friedmanTest(rows);
      report.recommendation = { method: 'Friedmanův test', reason: 'Normalita reziduí zamítnuta: neparametrická alternativa RM-ANOVA.' };
      report.result = { method: 'Friedmanův test (χ² aproximace)', statistic: { chi2: r.chi2, df: r.df }, p: r.p, n, effect: { kendallW: r.kendallW } };
    } else {
      report.recommendation = { method: 'ANOVA - opakovaná měření (Greenhouse-Geisser)', reason: 'Normalita reziduí nebyla zamítnuta, n ≥ 10; korekce Greenhouse-Geisser chrání před porušením sféricity.' };
      report.result = { method: 'ANOVA pro opakovaná měření (Greenhouse-Geisser)', statistic: { F: rm.F, df1: rm.df1GG, df2: rm.df2GG, epsilon: rm.epsilon }, p: rm.pGG, n, effect, reference: { method: 'RM-ANOVA bez korekce sféricity', F: rm.F, df1: rm.df1, df2: rm.df2, p: rm.p } };
    }
    annotateChoice(report, assess, method);
    if (report.result.p < alpha) report.postHoc = rmPostHoc(names, rows, method, alpha);
    report.notes.push(`Opakovaná měření: ${n} osob × ${k} měření. Řádek v datech musí odpovídat jedné osobě; osoby s chybějící hodnotou jsou vynechány.`);
    return finish(report, small);
  }

  if (design.goal === 'twoway') {
    const m = loadTwoWay(ds, design);
    const N = m.y.length, small = N < SMALL_N;
    const cells = new Map();
    m.y.forEach((v, i) => { const key = `${m.a[i]} / ${m.b[i]}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(v); });
    const cellSamples = [...cells].map(([name, values]) => ({ name, values }));
    report.groups = groupsTable(cellSamples);
    const full = m.replicated ? twoWayAnova(m.y, m.a, m.b) : null;
    const resid = (full || twoWayAnova(m.y, m.a, m.b, { interaction: false })).residuals;
    const normal = checkNormality(residualSample(resid), small, alpha, report, 'Test normality (rezidua)',
      'Shapiro-Wilk: normalita reziduí zamítnuta. Dvoufaktorová ANOVA ji předpokládá a neparametrická alternativa zde není k dispozici: výsledek interpretujte opatrně.');
    if (normal === false) report.warnings.push('Normalita reziduí byla zamítnuta: p-hodnoty dvoufaktorové ANOVA mohou být nepřesné. Posuďte grafy a zvažte transformaci dat (např. logaritmus).');
    if (m.replicated && cellSamples.every(s => s.values.length >= 2)) report.checks.push(leveneCheck(levene(cellSamples.map(s => s.values)), small, alpha));
    const assess = assessMethods('twoway', { small, normal, alpha, replicated: m.replicated });
    const method = pickMethod(design, 'twoway', assess);
    const withInter = method === 'anova2';
    if (withInter && !m.replicated) throw new Error('Interakci nelze odhadnout: v některých kombinacích faktorů je jen 1 měření. Zvolte model bez interakce.');
    const model = withInter ? full : twoWayAnova(m.y, m.a, m.b, { interaction: false });
    const nameOf = { A: design.factorA, B: design.factorB, AB: `${design.factorA} × ${design.factorB}` };
    report.recommendation = withInter
      ? { method: 'ANOVA - dvoufaktorová (s interakcí)', reason: 'Dva faktory a jejich interakce, součty čtverců typu III (kódování součtem nula).' }
      : { method: 'ANOVA - dvoufaktorová (bez interakce)', reason: 'Dva faktory bez interakce (v datech chybí opakování v buňkách nebo byl model zvolen uživatelem).' };
    report.result = { method: report.recommendation.method, n: N };
    report.tables = [
      {
        title: 'Tabulka ANOVA',
        head: ['Zdroj variability', 'SS', 'df', 'MS', 'F', 'p', 'parciální η²'],
        rows: [
          ...model.rows.map(r => [nameOf[r.term], r.ss, r.df, r.ms, r.F, fp(r.p), r.eta2p]),
          ['Rezidua', model.error.ss, model.error.df, model.error.ms, '', '', ''],
        ],
      },
      {
        title: 'Průměry v kombinacích faktorů',
        head: [`${design.factorA}`, `${design.factorB}`, 'n', 'průměr', 'SD'],
        rows: model.cells.map(c => [c.a, c.b, c.n, c.mean, c.sd]),
      },
    ];
    const sig = model.rows.map(r => ({ name: nameOf[r.term], term: r.term, significant: r.p < alpha }));
    report.summary = `Na hladině významnosti α = ${alpha.toLocaleString('cs-CZ')}: ` + sig.map(s => `${s.name} – ${s.significant ? 'statisticky významný' : 'statisticky nevýznamný'}`).join('; ') + '.';
    if (!model.balanced) report.warnings.push('Buňky nemají stejný počet měření: použity součty čtverců typu III (kódování součtem nula). Výsledky nevyváženého návrhu interpretujte opatrně.');
    if (sig.find(s => s.term === 'AB' && s.significant)) report.notes.push('Interakce je významná: vliv jednoho faktoru závisí na úrovni druhého, proto hlavní efekty interpretujte jen opatrně a sledujte průměry v kombinacích.');
    report.postHoc = twoWayPostHocs(m, model, sig, withInter, design, alpha);
    if (!report.postHoc.length) delete report.postHoc;
    if (!m.replicated && model.levelsA.length !== model.levelsB.length) {
      const blk = model.levelsA.length > model.levelsB.length ? design.factorA : design.factorB;
      report.notes.push(`Každá kombinace úrovní je změřena jednou (blokový návrh): „${blk}“ se považuje za blok (např. subjekty), jehož úrovně se post-hoc neporovnávají.`);
    }
    const two = sig.filter(x => x.term !== 'AB' && x.significant && (x.term === 'A' ? model.levelsA : model.levelsB).length === 2);
    if (two.length && !(withInter && sig.find(x => x.term === 'AB').significant)) report.notes.push(`${two.map(x => `„${x.name}“`).join(' a ')} má jen 2 úrovně: které se liší, plyne přímo z tabulky ANOVA a průměrů, post-hoc srovnání není potřeba.`);
    annotateChoice(report, assess, method);
    report.significant = sig.some(s => s.significant);
    if (small) report.notes.push('Při n < 10 neuvádějte jen hranici 0,05: uveďte velikost efektu a surová data (MM_1.9).');
    return report;
  }

  if (design.goal === 'cat') {
    const t = loadCat(ds, design);
    const small = t.n < 10;
    const assess = assessMethods('cat', { alpha, is2x2: t.is2x2, minExpected: t.chi.minExpected, shareBelow5: t.chi.shareBelow5, small });
    const method = pickMethod(design, 'cat', assess);
    if (method === 'fisher' && !t.is2x2) throw new Error('Fisherův exaktní test je implementován jen pro tabulku 2 × 2. Zvolte χ² test nezávislosti.');
    const rowSum = t.table.map(r => r.reduce((s, v) => s + v, 0));
    const colSum = t.cols.map((_, j) => t.table.reduce((s, r) => s + r[j], 0));
    report.notes.push(`Kontingenční tabulka: ${design.factorA} (řádky) × ${design.factorB} (sloupce), ${t.n} subjektů. Každý řádek dat musí být jeden nezávislý subjekt.`);
    report.checks.push({
      name: 'Očekávané četnosti', status: t.chi.minExpected >= 5 ? 'pass' : 'info',
      text: `Nejmenší očekávaná četnost je ${t.chi.minExpected.toLocaleString('cs-CZ', { maximumFractionDigits: 2 })}; pod 5 je ${Math.round(t.chi.shareBelow5 * 100)} % buněk. χ² aproximace vyžaduje očekávané četnosti alespoň 5${t.is2x2 ? ', jinak se použije Fisherův exaktní test' : ' (nejvýše 20 % buněk pod 5)'}.`,
    });
    report.tables = [
      { title: 'Pozorované četnosti', head: [`${design.factorA} \\ ${design.factorB}`, ...t.cols, 'celkem'], rows: [...t.rows.map((r, i) => [r, ...t.table[i], rowSum[i]]), ['celkem', ...colSum, t.n]] },
      { title: 'Řádková procenta', head: [`${design.factorA} \\ ${design.factorB}`, ...t.cols], rows: t.rows.map((r, i) => [r, ...t.table[i].map(v => `${(100 * v / rowSum[i]).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} %`)]) },
      { title: 'Očekávané četnosti (při nezávislosti)', head: [`${design.factorA} \\ ${design.factorB}`, ...t.cols], rows: t.rows.map((r, i) => [r, ...t.chi.expected[i]]) },
    ];
    if (method === 'fisher') {
      const r = fisherExact(t.table);
      report.recommendation = { method: 'Fisherův exaktní test', reason: t.chi.minExpected < 5 ? 'Tabulka 2 × 2 s očekávanou četností pod 5: přesný test místo χ² aproximace.' : 'Tabulka 2 × 2: přesný test.' };
      report.result = { method: 'Fisherův exaktní test (oboustranný)', p: r.p, n: t.n, effect: { oddsRatio: r.oddsRatio, cramerV: t.chi.cramerV } };
    } else {
      report.recommendation = { method: 'χ² test nezávislosti', reason: `Očekávané četnosti umožňují χ² aproximaci${t.chi.yates ? '; u tabulky 2 × 2 s Yatesovou opravou' : ''}.` };
      report.result = { method: t.chi.yates ? 'Pearsonův χ² test nezávislosti (Yatesova oprava)' : 'Pearsonův χ² test nezávislosti', statistic: { chi2: t.chi.chi2, df: t.chi.df }, p: t.chi.p, n: t.n, effect: { cramerV: t.chi.cramerV } };
      if (!t.is2x2 && t.chi.shareBelow5 > 0.2) report.warnings.push('Více než 20 % očekávaných četností je menší než 5: χ² aproximace je nepřesná. Zvažte sloučení řídce obsazených kategorií.');
    }
    annotateChoice(report, assess, method);
    if (report.result.p < alpha && !t.is2x2) {
      const ar = adjustedResiduals(t.table, alpha);
      report.postHoc = {
        ...ar, title: 'Post-hoc srovnání buněk (upravená standardizovaná rezidua)', rowLabel: design.factorA, colLabel: design.factorB,
        cells: ar.cells.map(c => ({ ...c, row: t.rows[c.i], col: t.cols[c.j] })),
        reason: `Po významném testu celé tabulky: které kombinace se vyskytují častěji nebo méně často, než odpovídá nezávislosti. Upravené reziduum má při nezávislosti přibližně normované normální rozdělení (|r| > 1,96 odpovídá p < 0,05 bez korekce); p-hodnoty jsou upraveny Bonferroniho korekcí na ${ar.cells.length} buněk.`,
      };
    }
    report.summary = `Na hladině významnosti α = ${alpha.toLocaleString('cs-CZ')} je souvislost mezi „${design.factorA}“ a „${design.factorB}“ ${report.result.p < alpha ? 'statisticky významná' : 'statisticky nevýznamná'}.`;
    report.notes.push('Cramérovo V: 0,1 slabá, 0,3 střední, 0,5 silná souvislost. Poměr šancí (odds ratio) u tabulky 2 × 2: 1 = žádná souvislost.');
    return finish(report, small);
  }

  const samples = loadGroups(ds, design);
  const minN = Math.min(...samples.map(s => s.values.length)), small = minN < SMALL_N;
  report.groups = groupsTable(samples);
  checkOutliers(samples, report);
  const normal = checkNormality(samples, small, alpha, report);
  report.notes.push('Nezávislost měření plyne z designu studie, ne z testu: obě oči téhož pacienta nebo opakovaná měření jednoho oka nejsou nezávislá (MM_1.10).');
  const shared = sharedSubjects(ds, design);
  if (shared) report.warnings.push(`Sloupec „${shared}“ naznačuje, že tíž subjekti byli změřeni ve více skupinách: skupiny pak nejsou nezávislé a tento test není vhodný. Zvolte ${design.goal === 'two' ? `„${GOALS.paired}“ (data v řádcích po subjektech)` : `„${GOALS.repeated}“ (data v řádcích po subjektech) nebo „${GOALS.twoway}“ s faktorem „${shared}“`}.`);

  if (design.goal === 'two') {
    const lev2 = levene(samples.map(s => s.values));
    const assess = assessMethods('two', { small, normal, alpha, levP: lev2.p });
    const method = pickMethod(design, 'two', assess);
    const [A, B] = samples, a = A.values, b = B.values;
    const sdPool = Math.sqrt(((a.length - 1) * sd(a) ** 2 + (b.length - 1) * sd(b) ** 2) / (a.length + b.length - 2));
    const effect = { meanDiff: mean(a) - mean(b), cohenD: sdPool > 0 ? (mean(a) - mean(b)) / sdPool : NaN };
    if (method === 'perm2') {
      const r = permutationTest(a, b);
      report.recommendation = { method: 'Exaktní permutační test (rozdíl průměrů)', reason: 'Malé vzorky (n < 10): přesná p-hodnota ze všech přeskupení dat, bez předpokladu normality (MM_1.9).' };
      report.result = { method: report.recommendation.method, p: r.p, exact: r.exact, permutations: r.permutations, effect };
      if (a.length < 4 || b.length < 4) report.warnings.push('Pro oboustrannou významnost na hladině 0,05 jsou u exaktních testů potřeba alespoň 4 měření v každé skupině.');
    } else if (method === 'welch') {
      const r = welchT(a, b);
      report.recommendation = { method: 'Welchův t-test', reason: 'Normalita nebyla zamítnuta, n ≥ 10; Welchova varianta nevyžaduje shodu rozptylů.' };
      report.result = { method: 'Welchův t-test', statistic: { t: r.t, df: r.df }, p: r.p, effect };
    } else if (method === 'student') {
      const r = studentT(a, b);
      report.checks.push(leveneCheck(lev2, small, alpha));
      report.recommendation = { method: 'Studentův t-test (shodné rozptyly)', reason: 'Porovnání průměrů při shodných rozptylech.' };
      report.result = { method: 'Studentův t-test (shodné rozptyly)', statistic: { t: r.t, df: r.df }, p: r.p, effect };
    } else if (method === 'boot2') {
      const r = bootstrapDiff(a, b, { alpha });
      bootResult(report, 'Bootstrap rozdílu průměrů', r, { ciLabel: `rozdíl průměrů (${A.name} − ${B.name})`, result: { effect } });
      if (Math.min(a.length, b.length) < 8) report.warnings.push('Při n < 8 je bootstrap nespolehlivý: převzorkování malého souboru nepokryje skutečnou variabilitu (MM_1.9).');
    } else if (method === 'bayes2') {
      bayesResult(report, 'Bayesův dvouvýběrový t-test', bayesTwoSample(a, b), a.length + b.length, { });
      report.result.effect = { ...report.result.effect, meanDiff: effect.meanDiff };
    } else {
      const r = mannWhitney(a, b);
      report.recommendation = { method: 'Mann-Whitneyův test', reason: 'Normalita zamítnuta: neparametrický test založený na pořadí.' };
      report.result = { method: 'Mann-Whitneyův test (asymptotický)', statistic: { U: r.U, z: r.z }, p: r.p, effect };
    }
    annotateChoice(report, assess, method);
    return finish(report, small);
  }

  const vals = samples.map(s => s.values);
  const lev = levene(vals);
  report.checks.push(leveneCheck(lev, small, alpha));
  const balanced = vals.every(v => v.length === vals[0].length);
  if (!balanced) report.warnings.push('Skupiny nejsou vyvážené: při nestejných rozptylech roste skutečná chyba I. druhu. Plánujte stejná n (MM_1.10).');
  const assess = assessMethods('multi', { small, normal, alpha, levP: lev.p, balanced });
  const method = pickMethod(design, 'multi', assess);
  const an = oneWayAnova(vals);
  const eta2 = an.ssb / (an.ssb + an.ssw);
  const effect = { eta2 };
  const parametric = method !== 'kruskal';
  if (method === 'permF') {
    const r = permutationF(vals);
    report.recommendation = { method: 'ANOVA - permutační F-test', reason: 'Malé n a nejistá normalita: přesná p-hodnota bez předpokladu tvaru rozdělení (MM_1.10).' };
    report.result = { method: 'Permutační F-test', p: r.p, exact: r.exact, permutations: r.permutations, effect, reference: { method: 'Klasická ANOVA (orientačně)', F: an.F, df1: an.df1, df2: an.df2, p: an.p } };
  } else if (method === 'anova') {
    report.recommendation = { method: 'ANOVA - klasická (Fisher)', reason: 'Normalita i shoda rozptylů nebyly zamítnuty, n ≥ 10.' };
    report.result = { method: 'Jednofaktorová ANOVA', statistic: { F: an.F, df1: an.df1, df2: an.df2 }, p: an.p, effect };
  } else if (method === 'welchanova') {
    const r = welchAnova(samples);
    report.recommendation = { method: 'ANOVA - Welch', reason: 'Normalita nebyla zamítnuta, ale rozptyly se liší (Levene): Welchova ANOVA udrží chybu I. druhu i při nestejných rozptylech (MM_1.10).' };
    report.result = { method: 'Welchova ANOVA', statistic: { F: r.F, df1: r.df1, df2: r.df2 }, p: r.p, effect };
  } else if (method === 'bfanova') {
    const r = brownForsytheAnova(vals);
    report.recommendation = { method: 'ANOVA - Brown-Forsythe', reason: 'Robustní varianta ANOVA pro nestejné rozptyly.' };
    report.result = { method: 'Brown-Forsytheova ANOVA', statistic: { F: r.F, df1: r.df1, df2: r.df2 }, p: r.p, effect };
  } else {
    const r = kruskalWallis(vals);
    report.recommendation = { method: 'Kruskal-Wallisův test', reason: 'Normalita zamítnuta: neparametrická alternativa ANOVA.' };
    report.result = { method: 'Kruskal-Wallisův test (χ² aproximace)', statistic: { H: r.H, df: r.df }, p: r.p, effect };
  }
  annotateChoice(report, assess, method);
  if (report.result.p < alpha) {
    if (method === 'permF') {
      report.postHoc = { ...pairwisePermutation(samples, alpha), reason: 'Po permutačním F-testu: exaktní permutační test rozdílu průměrů pro každou dvojici skupin, bez předpokladu normality; p-hodnoty jsou upraveny Holmovou korekcí vícenásobného srovnání. Dvojice A vs. B: rozdíl = A − B.' };
    } else if (parametric) {
      const robust = method === 'welchanova' || method === 'bfanova';
      const useGH = robust || !balanced || (!small && lev.p < alpha);
      report.postHoc = useGH
        ? { ...gamesHowell(samples, alpha), reason: 'Nestejná n nebo rozptyly, případně zvolená robustní ANOVA: Games-Howellův test udrží chybu I. druhu (MM_1.10). Předpokládá přibližnou normalitu.' }
        : { ...tukeyHSD(samples, alpha), reason: 'Vyvážené skupiny a shodné rozptyly: Tukey HSD (MM_1.10). Předpokládá přibližnou normalitu, při n < 10 ji nelze ověřit.' };
    } else {
      report.postHoc = { ...dunnTest(samples, alpha), reason: 'Po Kruskal-Wallisově testu: Dunnův test na průměrných pořadích s Holmovou korekcí vícenásobného srovnání. Porovnává rozdělení, ne přímo průměry.' };
    }
  }
  return finish(report, small);
}

function finish(report, small) {
  if (small) report.notes.push('Při n < 10 neuvádějte jen hranici 0,05: uveďte velikost efektu a surová data (MM_1.9).');
  report.significant = !report.result ? null : report.result.bf10 !== undefined ? report.result.bf10 >= 3 : report.result.p < report.alpha;
  return report;
}
