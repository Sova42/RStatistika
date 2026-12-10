// Které cíle analýzy lze s načteným souborem provést a jakou strukturu souboru jednotlivé cíle potřebují.
// Bez závislosti na DOM.

import { EXAMPLES } from './examples.js';

export const GOAL_NAMES = {
  describe: 'Popis dat',
  one: 'Jednovýběrový test',
  two: 'Dvě nezávislé skupiny (dvouvýběrový test)',
  paired: 'Párové srovnání',
  multi: 'Tři a více skupin',
  repeated: 'Opakovaná měření',
  twoway: 'Dvoufaktorové srovnání',
  cat: 'Souvislost dvou kategoriálních proměnných',
};

const MAX_LEVELS = 20;

// Struktura souboru potřebná pro jednotlivé cíle: popis, ukázka (hlavička a několik řádků) a id metody se vzorovým souborem.
export const REQUIREMENTS = {
  describe: {
    text: 'Alespoň jeden číselný sloupec.',
    sample: ['osoba;korekce_D', 'O01;-0,25', 'O02;-1,75', 'O03;-1,50'],
    example: 't1',
  },
  one: {
    text: 'Jeden číselný sloupec s měřeními, každý řádek je jedno měření. Referenční hodnotu μ0 zadáte v kroku 2.',
    sample: ['oko;sfericky_ekvivalent_D', 'O1;-0,25', 'O2;-0,50', 'O3;0,00', 'O4;-0,75'],
    example: 'perm1',
  },
  two: {
    text: 'Dlouhý formát: jeden číselný sloupec s hodnotami a jeden sloupec se značkou skupiny, který má právě 2 různé hodnoty. Každý řádek je jedno měření.',
    sample: ['skupina;pupila_mm', 'mladi;4,7', 'mladi;4,3', 'starsi;3,7', 'starsi;4,0'],
    example: 'welch',
  },
  paired: {
    text: 'Dva číselné sloupce se dvěma měřeními téhož subjektu. Každý řádek je jeden subjekt (osoba, oko, místo měření).',
    sample: ['osoba;rano;vecer', 'O01;1,02;1,04', 'O02;0,86;0,85', 'O03;1,04;1,16'],
    example: 'pairedt',
  },
  multi: {
    text: 'Dlouhý formát: jeden číselný sloupec s hodnotami a jeden sloupec se značkou skupiny, který má alespoň 3 různé hodnoty. Každý řádek je jedno měření.',
    sample: ['korekce;visus_logMAR', 'bryle;0,02', 'bryle;0,04', 'mekke_cocky;-0,04', 'tvrde_cocky;-0,08'],
    example: 'anova',
  },
  repeated: {
    text: 'Široký formát: alespoň 3 číselné sloupce, každý je jedno měření (čas, podmínka). Každý řádek je jeden subjekt.',
    sample: ['osoba;rano_D;poledne_D;vecer_D', 'O01;6,5;6,2;5,7', 'O02;7,9;7,4;7,0', 'O03;5,1;4,9;4,4'],
    example: 'rmanova',
  },
  twoway: {
    text: 'Dlouhý formát: jeden číselný sloupec s hodnotami a dva sloupce se značkami faktorů (každý alespoň 2 úrovně). V každé kombinaci úrovní musí být měření, pro odhad interakce alespoň 2.',
    sample: ['osvetlenost_lx;vekova_skupina;rychlost_slov_min', '300;mladi;172', '300;starsi;146', '500;mladi;186', '500;starsi;155'],
    example: 'anova2',
  },
  cat: {
    text: 'Dva sloupce se značkami kategorií (např. typ korekce a ano/ne), každý alespoň 2 různé hodnoty. Každý řádek je jeden subjekt; aplikace sama spočítá četnosti.',
    sample: ['osoba;korekce;suche_oko', 'O01;bryle;ne', 'O02;kontaktni_cocky;ano', 'O03;bryle;ano', 'O04;kontaktni_cocky;ne', 'O05;kontaktni_cocky;ano'],
    example: 'fisher',
  },
};

export const requirementExample = goal => {
  const id = REQUIREMENTS[goal]?.example;
  return id && EXAMPLES[id] ? EXAMPLES[id].file : null;
};

const keyOf = v => String(v ?? '').trim();

// Sloupce, které mohou sloužit jako značka skupiny nebo faktoru: 2 až 20 úrovní a alespoň jedna se opakuje.
// Číselný sloupec se počítá jen tehdy, pokud má nejvýše polovinu tolika úrovní, kolik má hodnot, a každá jeho
// úroveň se opakuje (např. 300, 500, 750 lx). Měřené hodnoty, třeba hodnocení 1–9, mívají i hodnoty jen jednou.
// Nemá-li soubor žádný jiný číselný sloupec s měřeními (široký formát, např. hodnocení 1–9 od 30 pozorovatelů),
// je číselný sloupec faktorem jen při vyvážených úrovních: plán pokusu bývá vyvážený, hodnocení prakticky nikdy.
export function groupColumns(ds) {
  const out = [];
  const plainNumeric = [];
  for (const c of ds.columns) {
    const vals = c.values.map(keyOf).filter(v => v !== '' && v !== 'NaN');
    const levels = [...new Set(vals)];
    const count = new Map();
    for (const v of vals) count.set(v, (count.get(v) || 0) + 1);
    const ok = levels.length >= 2 && levels.length <= MAX_LEVELS && levels.length < vals.length
      && (c.type !== 'numeric' || (levels.length <= vals.length / 2 && [...count.values()].every(n => n >= 2)));
    if (!ok) { if (c.type === 'numeric') plainNumeric.push(c.name); continue; }
    const balanced = new Set(count.values()).size === 1;
    out.push({ name: c.name, levels, numeric: c.type === 'numeric', balanced });
  }
  const result = plainNumeric.length ? out : out.filter(g => !g.numeric || g.balanced);
  return result.map(({ balanced, ...g }) => g);
}

// Všechny kombinace úrovní dvou sloupců se vyskytují stejně často (např. každý pacient × každý tonometr jednou):
// jde o plán pokusu, ne o pozorované kategorie, a kontingenční tabulka by nic neřekla.
export function balancedCrossed(valuesA, valuesB) {
  const count = new Map(), la = new Set(), lb = new Set();
  valuesA.forEach((v, i) => {
    const x = keyOf(v), y = keyOf(valuesB[i]);
    if (x === '' || y === '' || x === 'NaN' || y === 'NaN') return;
    la.add(x); lb.add(y);
    const k = `${x}\u0000${y}`;
    count.set(k, (count.get(k) || 0) + 1);
  });
  return count.size === la.size * lb.size && count.size > 0 && new Set(count.values()).size === 1;
}

function crossed(ds, a, b) {
  const ca = ds.columns.find(c => c.name === a.name), cb = ds.columns.find(c => c.name === b.name);
  const seen = new Set();
  ca.values.forEach((v, i) => {
    const x = keyOf(v), y = keyOf(cb.values[i]);
    if (x !== '' && y !== '' && x !== 'NaN' && y !== 'NaN') seen.add(`${x}\u0000${y}`);
  });
  return seen.size === a.levels.length * b.levels.length;
}

const catWord = n => `${n} ${n < 5 ? 'kategorie' : 'kategorií'}`;
const levelsWord = n => `${n} ${n < 5 ? 'úrovně' : 'úrovní'}`;

const list = names => names.map(n => `„${n}“`).join(', ');

// Pro každý cíl vrátí { goal, name, ok, text, design? }: zda ho soubor umožňuje a čím (nebo proč ne);
// design jsou vhodné sloupce pro krok 2.
export function feasibleGoals(ds) {
  const numeric = ds.columns.filter(c => c.type === 'numeric').map(c => c.name);
  const groups = groupColumns(ds);
  const groupNames = new Set(groups.map(g => g.name));
  const valuesFor = g => {
    const v = numeric.filter(n => n !== g.name);
    const plain = v.filter(n => !groupNames.has(n));
    return plain.length ? plain : v;
  };
  const plainNum = numeric.filter(n => !groupNames.has(n));
  const meas = plainNum.length ? plainNum : numeric;
  const res = {};

  res.describe = numeric.length
    ? { ok: true, text: `popisné statistiky ${numeric.length === 1 ? 'sloupce' : 'sloupců'} ${list(numeric)}` }
    : { ok: false, text: 'soubor nemá žádný číselný sloupec' };

  res.one = numeric.length
    ? { ok: true, text: `porovnání sloupce ${list(meas.slice(0, 3))}${meas.length > 3 ? ' aj.' : ''} s referenční hodnotou μ0`, design: { valueCol: meas[0] } }
    : { ok: false, text: 'chybí číselný sloupec' };

  const two = groups.filter(g => g.levels.length === 2 && valuesFor(g).length);
  res.two = two.length
    ? { ok: true, text: `hodnoty ${list(valuesFor(two[0]).slice(0, 2))} rozdělené podle sloupce „${two[0].name}“ (${two[0].levels.join(' × ')})`, design: { groupCol: two[0].name, valueCol: valuesFor(two[0])[0] } }
    : { ok: false, text: 'chybí sloupec se značkou skupiny, který má právě 2 různé hodnoty' };

  // Číselný sloupec se značkou faktoru (např. 300/500/750 lx) není měření: pro párová a opakovaná měření se nepočítá.
  const factorNote = n => (numeric.length >= n && plainNum.length < n ? ` (${list(numeric.filter(c => groupNames.has(c)))} je značka skupiny, ne měření)` : '');
  res.paired = plainNum.length >= 2
    ? { ok: true, text: `dva číselné sloupce ze ${plainNum.length} (${list(plainNum.slice(0, 4))}${plainNum.length > 4 ? ' aj.' : ''}), např. „${plainNum[0]}“ a „${plainNum[1]}“`, design: { valueCol: plainNum[0], col2: plainNum[1] } }
    : { ok: false, text: `potřebuje 2 číselné sloupce s měřeními, soubor jich má ${plainNum.length}${factorNote(2)}` };

  // Při více kandidátech je zkoumaným faktorem spíš sloupec s méně úrovněmi (tonometr × pacient).
  const multi = groups.filter(g => g.levels.length >= 3 && valuesFor(g).length).sort((a, b) => a.levels.length - b.levels.length);
  res.multi = multi.length
    ? { ok: true, text: `hodnoty ${list(valuesFor(multi[0]).slice(0, 2))} rozdělené podle sloupce „${multi[0].name}“ (${multi[0].levels.length} skupin)`, design: { groupCol: multi[0].name, valueCol: valuesFor(multi[0])[0] } }
    : { ok: false, text: 'chybí sloupec se značkou skupiny, který má alespoň 3 různé hodnoty' };

  res.repeated = plainNum.length >= 3
    ? { ok: true, text: `alespoň 3 z číselných sloupců ${list(plainNum.slice(0, 4))}${plainNum.length > 4 ? ' aj.' : ''} jako opakovaná měření`, design: { cols: plainNum.slice(0, 3) } }
    : { ok: false, text: `potřebuje alespoň 3 číselné sloupce s měřeními, soubor jich má ${plainNum.length}${factorNote(3)}` };

  let pair = null;
  for (let i = 0; i < groups.length && !pair; i++) {
    for (let j = i + 1; j < groups.length && !pair; j++) {
      const v = numeric.filter(n => n !== groups[i].name && n !== groups[j].name);
      const vp = v.filter(n => !groupNames.has(n));
      if (v.length && crossed(ds, groups[i], groups[j])) pair = { a: groups[i], b: groups[j], v: vp.length ? vp : v };
    }
  }
  res.twoway = pair
    ? { ok: true, text: `hodnoty „${pair.v[0]}“ podle faktorů „${pair.a.name}“ (${levelsWord(pair.a.levels.length)}) a „${pair.b.name}“ (${levelsWord(pair.b.levels.length)})`, design: { factorA: pair.a.name, factorB: pair.b.name, valueCol: pair.v[0] } }
    : { ok: false, text: groups.length < 2 ? 'chybí dva sloupce se značkami faktorů' : 'sloupce se značkami nepokrývají všechny kombinace úrovní' };

  const cats = [...groups.filter(g => !g.numeric), ...groups.filter(g => g.numeric)];
  const colOf = g => ds.columns.find(c => c.name === g.name).values;
  let catPair = null;
  for (let i = 0; i < cats.length && !catPair; i++) {
    for (let j = i + 1; j < cats.length && !catPair; j++) {
      if (!balancedCrossed(colOf(cats[i]), colOf(cats[j]))) catPair = [cats[i], cats[j]];
    }
  }
  res.cat = catPair
    ? { ok: true, text: `četnosti kombinací „${catPair[0].name}“ (${catWord(catPair[0].levels.length)}) × „${catPair[1].name}“ (${catWord(catPair[1].levels.length)})`, design: { factorA: catPair[0].name, factorB: catPair[1].name } }
    : { ok: false, text: cats.length >= 2
      ? 'sloupce se značkami tvoří plán pokusu (každá kombinace se vyskytuje stejně často), ne pozorované kategorie'
      : 'chybí dva sloupce se značkami kategorií (každý alespoň 2 různé hodnoty, které se opakují)' };

  return Object.keys(GOAL_NAMES).map(goal => ({ goal, name: GOAL_NAMES[goal], ...res[goal] }));
}

export function goalFits(ds, goal) {
  const g = feasibleGoals(ds).find(x => x.goal === goal);
  return g ? g.ok : false;
}
