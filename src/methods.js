export const METHODS = {
  two: [
    { id: 'perm2', label: 'Exaktní permutační test (rozdíl průměrů)', desc: 'bez předpokladu normality, přesná p-hodnota; vhodný hlavně pro malé vzorky' },
    { id: 'welch', label: 'Welchův t-test', desc: 'porovnání průměrů bez nutnosti shody rozptylů; předpokládá přibližnou normalitu' },
    { id: 'student', label: 'Studentův t-test (shodné rozptyly)', desc: 'porovnání průměrů při shodných rozptylech; předpokládá přibližnou normalitu' },
    { id: 'mannwhitney', label: 'Mann-Whitneyův test', desc: 'neparametrický test založený na pořadí hodnot' },
  ],
  paired: [
    { id: 'permpaired', label: 'Párový permutační test (náhodné změny znaménka rozdílů)', desc: 'bez předpokladu normality, přesná p-hodnota; vhodný hlavně pro malý počet párů' },
    { id: 'pairedt', label: 'Párový t-test', desc: 'testuje průměr rozdílů; předpokládá přibližnou normalitu rozdílů' },
    { id: 'wilcoxon', label: 'Wilcoxonův znaménkový test', desc: 'neparametrický test založený na pořadí absolutních rozdílů; předpokládá souěmerné rozdělení rozdílů' },
  ],
  multi: [
    { id: 'permF', label: 'Permutační F-test', desc: 'bez předpokladu tvaru rozdělení, přesná p-hodnota; vhodný pro malé vzorky' },
    { id: 'anova', label: 'Jednofaktorová ANOVA', desc: 'porovnání průměrů; předpokládá normalitu a shodu rozptylů' },
    { id: 'welchanova', label: 'Welchova ANOVA', desc: 'porovnání průměrů při nestejných rozptylech; předpokládá přibližnou normalitu' },
    { id: 'bfanova', label: 'Brown-Forsytheova ANOVA', desc: 'porovnání průměrů robustní vůči nestejným rozptylům (alternativa Welchovy ANOVA); předpokládá přibližnou normalitu' },
    { id: 'kruskal', label: 'Kruskal-Wallisův test', desc: 'neparametrická alternativa ANOVA založená na pořadí' },
  ],
};

const PARAMETRIC = new Set(['welch', 'student', 'pairedt', 'anova', 'welchanova', 'bfanova']);
const RANK = new Set(['mannwhitney', 'kruskal']);

export const methodIds = goal => (METHODS[goal] || []).map(m => m.id);

export function autoMethod(goal, c) {
  if (goal === 'two') return c.small ? 'perm2' : c.normal ? 'welch' : 'mannwhitney';
  if (goal === 'paired') return c.small || c.normal === false ? 'permpaired' : 'pairedt';
  if (goal === 'multi') {
    if (c.small) return 'permF';
    if (!c.normal) return 'kruskal';
    return c.levP >= c.alpha ? 'anova' : 'welchanova';
  }
  return null;
}

export function cautionFor(id, c) {
  const notes = [];
  if (PARAMETRIC.has(id)) {
    if (c.small) notes.push('Při n < 10 nelze ověřit normalitu, kterou tato metoda předpokládá.');
    else if (c.normal === false) notes.push('Shapiro-Wilkův test normalitu zamítl, tato metoda ji předpokládá.');
  }
  if (id === 'anova' && !c.small && c.levP < c.alpha) {
    notes.push('Levenův test zamítl shodu rozptylů, vhodnější je Welchova ANOVA.');
  }
  if (id === 'student' && !c.small && c.levP < c.alpha) {
    notes.push('Levenův test zamítl shodu rozptylů, vhodnější je Welchův t-test.');
  }
  if (RANK.has(id) && c.small) {
    notes.push('Při n < 10 je asymptotická aproximace nepřesná, vhodnější je permutační test.');
  }
  if (id === 'wilcoxon' && c.nonZero !== undefined && c.nonZero < 6) {
    notes.push('Při méně než 6 nenulových rozdílech nelze oboustranně dosáhnout p < 0,05.');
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
