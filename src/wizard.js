import { summary, mean, sd } from './stats/descriptive.js';
import { welchT, pairedT, mannWhitney, oneWayAnova } from './stats/tests.js';
import { shapiroWilk, levene, kruskalWallis } from './stats/assumptions.js';
import { permutationTest } from './stats/smallsample.js';
import { signFlipTest, permutationF } from './stats/exact.js';
import { dixonQ } from './stats/outliers.js';
import { tukeyHSD, gamesHowell, welchAnova } from './stats/posthoc.js';
import { dunnTest } from './stats/dunn.js';
import { studentT, brownForsytheAnova, wilcoxonSignedRank } from './stats/variants.js';
import { assessMethods, methodIds } from './methods.js';

export const GOALS = {
  describe: 'Popis dat',
  two: 'Porovnání dvou nezávislých skupin',
  paired: 'Párové srovnání (před/po)',
  multi: 'Porovnání tří a více skupin',
};

const SMALL_N = 10;

function column(ds, name) {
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
  const samples = splitByGroup(ds, design.valueCol, design.groupCol);
  const k = samples.length;
  if (design.goal === 'two' && k !== 2) throw new Error(`Pro dvě skupiny musí mít sloupec "${design.groupCol}" právě 2 úrovně (nalezeno ${k}).`);
  if (design.goal === 'multi' && k < 3) throw new Error(`Pro srovnání více skupin jsou potřeba alespoň 3 úrovně (nalezeno ${k}).`);
  if (samples.some(s => s.values.length < 2)) throw new Error('Každá skupina musí mít alespoň 2 měření.');
  return samples;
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

function checkNormality(samples, small, alpha, report, label = 'Test normality') {
  if (small) {
    report.checks.push({ name: label, status: 'skipped', text: 'Vynecháno: při n < 10 má Shapiro-Wilkův test velmi nízkou sílu a vysoké p-hodnoty by neprokazovaly normalitu, jen nedostatek dat (MM_1.9).' });
    return null;
  }
  const rows = shapiroRows(samples);
  const ok = normalFrom(rows, alpha);
  report.checks.push({
    name: label, status: ok ? 'pass' : 'fail', rows,
    text: ok ? 'Shapiro-Wilk: normalita nebyla zamítnuta.' : 'Shapiro-Wilk: normalita zamítnuta nebo ji nelze ověřit, zvolena neparametrická alternativa.',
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

export function suggestMethods(ds, design) {
  const alpha = design.alpha ?? 0.05;
  if (design.goal === 'paired') {
    const { diffs } = loadPairs(ds, design);
    const small = diffs.length < SMALL_N;
    const normal = small ? null : normalFrom(shapiroRows([{ name: 'rozdíly', values: diffs }]), alpha);
    return assessMethods('paired', { small, normal, alpha, nonZero: diffs.filter(d => d !== 0).length });
  }
  if (design.goal === 'two' || design.goal === 'multi') {
    const samples = loadGroups(ds, design);
    const vals = samples.map(s => s.values);
    const small = Math.min(...vals.map(v => v.length)) < SMALL_N;
    const ctx = { small, normal: small ? null : normalFrom(shapiroRows(samples), alpha), alpha, levP: levene(vals).p };
    if (design.goal === 'multi') ctx.balanced = vals.every(v => v.length === vals[0].length);
    return assessMethods(design.goal, ctx);
  }
  return { auto: null, options: [] };
}

export function analyze(ds, design) {
  const alpha = design.alpha ?? 0.05;
  const report = { goal: design.goal, goalLabel: GOALS[design.goal], alpha, groups: [], checks: [], warnings: [], notes: [], recommendation: null, result: null };

  if (design.goal === 'describe') {
    report.groups = ds.columns.filter(c => c.type === 'numeric').map(c => ({ name: c.name, ...summary(c.values) }));
    report.notes.push('Vyberte cíl analýzy, pokud chcete porovnávat skupiny.');
    return report;
  }

  if (design.goal === 'paired') {
    const { a, b, xs, ys, diffs } = loadPairs(ds, design);
    const n = diffs.length, small = n < SMALL_N;
    report.groups = groupsTable([{ name: a.name, values: xs }, { name: b.name, values: ys }, { name: `rozdíl (${a.name} - ${b.name})`, values: diffs }]);
    checkOutliers([{ name: `rozdíl`, values: diffs }], report);
    const normal = checkNormality([{ name: 'rozdíly', values: diffs }], small, alpha, report);
    const assess = assessMethods('paired', { small, normal, alpha, nonZero: diffs.filter(d => d !== 0).length });
    const method = pickMethod(design, 'paired', assess);
    const effect = { meanDiff: mean(diffs), dz: sd(diffs) > 0 ? mean(diffs) / sd(diffs) : NaN };
    if (method === 'permpaired') {
      const r = signFlipTest(diffs);
      report.recommendation = {
        method: 'Párový permutační test (náhodné změny znaménka rozdílů)',
        reason: small ? 'Malý počet párů (n < 10): exaktní test bez předpokladu normality (MM_1.9).' : 'Normalita rozdílů zamítnuta: neparametrická alternativa párového t-testu.',
      };
      report.result = { method: report.recommendation.method, p: r.pTwoSided, pOneSided: r.pOneSided, exact: r.exact, permutations: r.permutations, n, nonZero: r.nonZero, effect };
      if (r.nonZero < 6) report.warnings.push(`Nenulových párů je ${r.nonZero}: při méně než 6 nelze oboustranně dosáhnout p < 0,05 ani u exaktního testu (nejnižší možné p = ${(2 / 2 ** r.nonZero).toFixed(4)}).`);
    } else if (method === 'wilcoxon') {
      const r = wilcoxonSignedRank(diffs);
      report.recommendation = { method: 'Wilcoxonův znaménkový test', reason: 'Neparametrický test založený na pořadí absolutních rozdílů; předpokládá souěmerné rozdělení rozdílů.' };
      report.result = {
        method: r.exact ? 'Wilcoxonův znaménkový test (přesný)' : 'Wilcoxonův znaménkový test (asymptotický)',
        statistic: { T: r.T, n: r.n }, p: r.p, n, effect,
        ...(r.exact ? { exact: true, permutations: 2 ** r.n } : {}),
      };
      if (r.n < 6) report.warnings.push(`Nenulových rozdílů je ${r.n}: při méně než 6 nelze oboustranně dosáhnout p < 0,05.`);
    } else {
      const r = pairedT(xs, ys);
      report.recommendation = { method: 'Párový t-test', reason: 'Normalita rozdílů nebyla zamítnuta, n ≥ 10.' };
      report.result = { method: 'Párový t-test', statistic: { t: r.t, df: r.df }, p: r.p, n, effect };
    }
    annotateChoice(report, assess, method);
    report.notes.push('Při n < 10 zobrazte všechna měření (bodový graf) a uveďte medián, rozpětí a přesnou p-hodnotu.');
    return finish(report, small);
  }

  const samples = loadGroups(ds, design);
  const minN = Math.min(...samples.map(s => s.values.length)), small = minN < SMALL_N;
  report.groups = groupsTable(samples);
  checkOutliers(samples, report);
  const normal = checkNormality(samples, small, alpha, report);
  report.notes.push('Nezávislost měření plyne z designu studie, ne z testu: obě oči téhož pacienta nebo opakovaná měření jednoho oka nejsou nezávislá (MM_1.10).');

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
    report.recommendation = { method: 'Permutační F-test', reason: 'Malé n a nejistá normalita: přesná p-hodnota bez předpokladu tvaru rozdělení (MM_1.10).' };
    report.result = { method: 'Permutační F-test', p: r.p, exact: r.exact, permutations: r.permutations, effect, reference: { method: 'Klasická ANOVA (orientačně)', F: an.F, df1: an.df1, df2: an.df2, p: an.p } };
  } else if (method === 'anova') {
    report.recommendation = { method: 'Jednofaktorová ANOVA', reason: 'Normalita i shoda rozptylů nebyly zamítnuty, n ≥ 10.' };
    report.result = { method: 'Jednofaktorová ANOVA', statistic: { F: an.F, df1: an.df1, df2: an.df2 }, p: an.p, effect };
  } else if (method === 'welchanova') {
    const r = welchAnova(samples);
    report.recommendation = { method: 'Welchova ANOVA', reason: 'Normalita nebyla zamítnuta, ale rozptyly se liší (Levene): Welchova ANOVA udrží chybu I. druhu i při nestejných rozptylech (MM_1.10).' };
    report.result = { method: 'Welchova ANOVA', statistic: { F: r.F, df1: r.df1, df2: r.df2 }, p: r.p, effect };
  } else if (method === 'bfanova') {
    const r = brownForsytheAnova(vals);
    report.recommendation = { method: 'Brown-Forsytheova ANOVA', reason: 'Robustní varianta ANOVA pro nestejné rozptyly.' };
    report.result = { method: 'Brown-Forsytheova ANOVA', statistic: { F: r.F, df1: r.df1, df2: r.df2 }, p: r.p, effect };
  } else {
    const r = kruskalWallis(vals);
    report.recommendation = { method: 'Kruskal-Wallisův test', reason: 'Normalita zamítnuta: neparametrická alternativa ANOVA.' };
    report.result = { method: 'Kruskal-Wallisův test (χ² aproximace)', statistic: { H: r.H, df: r.df }, p: r.p, effect };
  }
  annotateChoice(report, assess, method);
  if (report.result.p < alpha) {
    if (parametric) {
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
  report.significant = report.result ? report.result.p < report.alpha : null;
  return report;
}
