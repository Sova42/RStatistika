export const METHODS = {
  one: [
    { id: 'perm1', label: 'Jednovýběrový permutační test (změny znaménka)', desc: 'bez předpokladu normality, přesná p-hodnota; vhodný hlavně pro malé vzorky' },
    { id: 't1', label: 'Jednovýběrový t-test', desc: 'porovná průměr s referenční hodnotou; předpokládá přibližnou normalitu' },
    { id: 'wilcoxon1', label: 'Jednovýběrový Wilcoxonův test', desc: 'neparametrický test založený na pořadí odchylek od referenční hodnoty; předpokládá souměrné rozdělení' },
  ],
  two: [
    { id: 'perm2', label: 'Exaktní permutační test (rozdíl průměrů)', desc: 'bez předpokladu normality, přesná p-hodnota; vhodný hlavně pro malé vzorky' },
    { id: 'welch', label: 'Welchův t-test', desc: 'porovnání průměrů bez nutnosti shody rozptylů; předpokládá přibližnou normalitu' },
    { id: 'student', label: 'Studentův t-test (shodné rozptyly)', desc: 'porovnání průměrů při shodných rozptylech; předpokládá přibližnou normalitu' },
    { id: 'mannwhitney', label: 'Mann-Whitneyův test', desc: 'neparametrický test založený na pořadí hodnot' },
  ],
  paired: [
    { id: 'permpaired', label: 'Párový permutační test (náhodné změny znaménka rozdílů)', desc: 'bez předpokladu normality, přesná p-hodnota; vhodný hlavně pro malý počet párů' },
    { id: 'pairedt', label: 'Párový t-test', desc: 'testuje průměr rozdílů; předpokládá přibližnou normalitu rozdílů' },
    { id: 'wilcoxon', label: 'Wilcoxonův znaménkový test', desc: 'neparametrický test založený na pořadí absolutních rozdílů; předpokládá souměrné rozdělení rozdílů' },
  ],
  multi: [
    { id: 'permF', label: 'ANOVA - permutační F-test', desc: 'bez předpokladu tvaru rozdělení, přesná p-hodnota; vhodný pro malé vzorky' },
    { id: 'anova', label: 'ANOVA - klasická (Fisher)', desc: 'porovnání průměrů; předpokládá normalitu a shodu rozptylů' },
    { id: 'welchanova', label: 'ANOVA - Welch', desc: 'porovnání průměrů při nestejných rozptylech; předpokládá přibližnou normalitu' },
    { id: 'bfanova', label: 'ANOVA - Brown-Forsythe', desc: 'porovnání průměrů robustní vůči nestejným rozptylům (alternativa Welchovy ANOVA); předpokládá přibližnou normalitu' },
    { id: 'kruskal', label: 'Kruskal-Wallisův test (neparametrická obdoba ANOVA)', desc: 'neparametrická alternativa ANOVA založená na pořadí' },
  ],
  repeated: [
    { id: 'permRM', label: 'ANOVA - opakovaná měření (permutační)', desc: 'bez předpokladu normality a sféricity, přesná p-hodnota; vhodná hlavně pro malý počet osob' },
    { id: 'rmanova', label: 'ANOVA - opakovaná měření (Greenhouse-Geisser)', desc: 'porovnání průměrů téhož souboru v čase nebo za podmínek; korekce na porušení sféricity; předpokládá přibližnou normalitu reziduí' },
    { id: 'friedman', label: 'Friedmanův test (neparametrická obdoba RM-ANOVA)', desc: 'neparametrický test založený na pořadí v rámci každé osoby' },
  ],
  twoway: [
    { id: 'anova2', label: 'ANOVA - dvoufaktorová (s interakcí)', desc: 'vliv dvou faktorů a jejich interakce, součty čtverců typu III; předpokládá přibližnou normalitu reziduí a shodu rozptylů' },
    { id: 'anova2add', label: 'ANOVA - dvoufaktorová (bez interakce)', desc: 'vliv dvou faktorů za předpokladu, že se neovlivňují; použitelná i bez opakování v buňkách' },
  ],
};

const PARAMETRIC = new Set(['welch', 'student', 'pairedt', 't1', 'anova', 'welchanova', 'bfanova', 'rmanova', 'anova2', 'anova2add']);
const RANK = new Set(['mannwhitney', 'kruskal', 'friedman']);

export const methodIds = goal => (METHODS[goal] || []).map(m => m.id);

export function autoMethod(goal, c) {
  if (goal === 'one') return c.small || c.normal === false ? 'perm1' : 't1';
  if (goal === 'two') return c.small ? 'perm2' : c.normal ? 'welch' : 'mannwhitney';
  if (goal === 'paired') return c.small || c.normal === false ? 'permpaired' : 'pairedt';
  if (goal === 'multi') {
    if (c.small) return 'permF';
    if (!c.normal) return 'kruskal';
    return c.levP >= c.alpha ? 'anova' : 'welchanova';
  }
  if (goal === 'repeated') return c.small ? 'permRM' : c.normal === false ? 'friedman' : 'rmanova';
  if (goal === 'twoway') return c.replicated === false ? 'anova2add' : 'anova2';
  return null;
}

export function cautionFor(id, c) {
  const notes = [];
  if (PARAMETRIC.has(id)) {
    if (c.small) notes.push('Při n < 10 nelze ověřit normalitu, kterou tato metoda předpokládá.');
    else if (c.normal === false) notes.push('Shapiro-Wilkův test normalitu zamítl, tato metoda ji předpokládá.');
  }
  if (id === 'anova' && !c.small && c.levP < c.alpha) {
    notes.push('Levenův test zamítl shodu rozptylů, vhodnější je ANOVA - Welch.');
  }
  if (id === 'student' && !c.small && c.levP < c.alpha) {
    notes.push('Levenův test zamítl shodu rozptylů, vhodnější je Welchův t-test.');
  }
  if (RANK.has(id) && c.small) {
    notes.push('Při n < 10 je asymptotická aproximace nepřesná, vhodnější je permutační test.');
  }
  if ((id === 'wilcoxon' || id === 'wilcoxon1') && c.nonZero !== undefined && c.nonZero < 6) {
    notes.push('Při méně než 6 nenulových rozdílech nelze oboustranně dosáhnout p < 0,05.');
  }
  if (id === 'anova2' && c.replicated === false) {
    notes.push('V některých buňkách je jen 1 měření: interakci nelze odhadnout, použijte model bez interakce.');
  }
  if (id === 'anova2add' && c.replicated !== false) {
    notes.push('Model bez interakce je oprávněný jen tehdy, pokud interakci z odborných důvodů nepředpokládáte; jinak může zkreslit hlavní efekty.');
  }
  return notes.join(' ');
}

export function assessMethods(goal, c) {
  const list = METHODS[goal];
  if (!list) return { auto: null, options: [] };
  const auto = autoMethod(goal, c);
  const options = list.map(m => {
    const recommended = m.id === auto;
    const note = recommended ? '' : cautionFor(m.id, c);
    return { id: m.id, label: m.label, desc: m.desc, recommended, status: recommended ? 'recommended' : note ? 'caution' : 'suitable', note };
  });
  return { auto, options };
}
