import { METHODS } from './methods.js';

// Vzorové soubory CSV pro jednotlivé metody (zaměření optometrie a fotometrie).
// manual: wizard doporučí jinou metodu, tuto je třeba zvolit v „Ostatní metody“.
// design: nastavení kroku 2, se kterým wizard metodu doporučí nebo nabídne bez výhrady (ověřuje test/examples.test.js).

export const EXAMPLES_DIR = 'examples/';
export const EXAMPLES_ZIP = 'RStatistika-priklady.zip';

export const EXAMPLES = {
  perm1: {
    file: 'zbytkova-refrakce-po-operaci.csv', field: 'optometrie',
    title: 'Zbytková refrakce 8 očí po refrakční operaci',
    setup: 'hodnoty: sfericky_ekvivalent_D, μ0 = 0',
    design: { goal: 'one', valueCol: 'sfericky_ekvivalent_D', mu0: 0 },
  },
  t1: {
    file: 'oci-korekce-populace.csv', field: 'optometrie',
    title: 'Korekce (D) 30 osob proti emetropii',
    setup: 'hodnoty: korekce_D, μ0 = 0',
    design: { goal: 'one', valueCol: 'korekce_D', mu0: 0 },
  },
  wilcoxon1: {
    manual: true,
    file: 'luxmetr-kalibrace-normal.csv', field: 'fotometrie',
    title: 'Luxmetr: 20 měření na světelném normálu 1000 lx',
    setup: 'hodnoty: osvetlenost_lx, μ0 = 1000',
    design: { goal: 'one', valueCol: 'osvetlenost_lx', mu0: 1000 },
  },
  boot1: {
    manual: true,
    file: 'luxmetr-kalibrace-normal.csv', field: 'fotometrie',
    title: 'Luxmetr: 20 měření na světelném normálu 1000 lx',
    setup: 'hodnoty: osvetlenost_lx, μ0 = 1000',
    design: { goal: 'one', valueCol: 'osvetlenost_lx', mu0: 1000 },
  },
  bayes1: {
    manual: true,
    file: 'zbytkova-refrakce-po-operaci.csv', field: 'optometrie',
    title: 'Zbytková refrakce 8 očí po refrakční operaci',
    setup: 'hodnoty: sfericky_ekvivalent_D, μ0 = 0',
    design: { goal: 'one', valueCol: 'sfericky_ekvivalent_D', mu0: 0 },
  },
  perm2: {
    file: 'osvetlenost-led-zarivka.csv', field: 'fotometrie',
    title: 'Osvětlenost pracovní roviny, LED a zářivková svítidla (6 + 6)',
    setup: 'skupiny: svitidlo, hodnoty: osvetlenost_lx',
    design: { goal: 'two', groupCol: 'svitidlo', valueCol: 'osvetlenost_lx' },
  },
  welch: {
    file: 'pupila-vekove-skupiny.csv', field: 'optometrie',
    title: 'Průměr zornice ve dvou věkových skupinách (15 + 15)',
    setup: 'skupiny: skupina, hodnoty: pupila_mm',
    design: { goal: 'two', groupCol: 'skupina', valueCol: 'pupila_mm' },
  },
  student: {
    manual: true,
    file: 'merny-vykon-led-zarovek.csv', field: 'fotometrie',
    title: 'Měrný světelný výkon dvou typů LED žárovek (12 + 12)',
    setup: 'skupiny: typ, hodnoty: merny_vykon_lm_W',
    design: { goal: 'two', groupCol: 'typ', valueCol: 'merny_vykon_lm_W' },
  },
  mannwhitney: {
    file: 'doba-adaptace-na-tmu.csv', field: 'optometrie',
    title: 'Doba adaptace na tmu, zdraví a pacienti s glaukomem (15 + 15)',
    setup: 'skupiny: skupina, hodnoty: doba_adaptace_s',
    design: { goal: 'two', groupCol: 'skupina', valueCol: 'doba_adaptace_s' },
  },
  boot2: {
    manual: true,
    file: 'doba-adaptace-na-tmu.csv', field: 'optometrie',
    title: 'Doba adaptace na tmu, zdraví a pacienti s glaukomem (15 + 15)',
    setup: 'skupiny: skupina, hodnoty: doba_adaptace_s',
    design: { goal: 'two', groupCol: 'skupina', valueCol: 'doba_adaptace_s' },
  },
  bayes2: {
    manual: true,
    file: 'osvetlenost-led-zarivka.csv', field: 'fotometrie',
    title: 'Osvětlenost pracovní roviny, LED a zářivková svítidla (6 + 6)',
    setup: 'skupiny: svitidlo, hodnoty: osvetlenost_lx',
    design: { goal: 'two', groupCol: 'svitidlo', valueCol: 'osvetlenost_lx' },
  },
  permpaired: {
    file: 'efekt-figury-mala-sada.csv', field: 'optometrie',
    title: 'Průměr zornice bez fixační figury a s ní (6 osob)',
    setup: 'první měření: bez_figury_mm, druhé: s_figurou_mm',
    design: { goal: 'paired', valueCol: 'bez_figury_mm', col2: 's_figurou_mm' },
  },
  pairedt: {
    file: 'rozlisovaci-schopnost-oka.csv', field: 'optometrie',
    title: 'Rozlišovací schopnost oka ráno a večer (10 osob)',
    setup: 'první měření: rano, druhé: vecer',
    design: { goal: 'paired', valueCol: 'rano', col2: 'vecer' },
  },
  wilcoxon: {
    manual: true,
    file: 'dva-luxmetry-stejna-mista.csv', field: 'fotometrie',
    title: 'Dva luxmetry na stejných 14 místech',
    setup: 'první měření: luxmetr_A_lx, druhé: luxmetr_B_lx',
    design: { goal: 'paired', valueCol: 'luxmetr_A_lx', col2: 'luxmetr_B_lx' },
  },
  bootpaired: {
    manual: true,
    file: 'dva-luxmetry-stejna-mista.csv', field: 'fotometrie',
    title: 'Dva luxmetry na stejných 14 místech',
    setup: 'první měření: luxmetr_A_lx, druhé: luxmetr_B_lx',
    design: { goal: 'paired', valueCol: 'luxmetr_A_lx', col2: 'luxmetr_B_lx' },
  },
  bayespaired: {
    manual: true,
    file: 'efekt-figury-mala-sada.csv', field: 'optometrie',
    title: 'Průměr zornice bez fixační figury a s ní (6 osob)',
    setup: 'první měření: bez_figury_mm, druhé: s_figurou_mm',
    design: { goal: 'paired', valueCol: 'bez_figury_mm', col2: 's_figurou_mm' },
  },
  fisher: {
    file: 'suche-oko-cocky-bryle.csv', field: 'optometrie',
    title: 'Suché oko u nositelů kontaktních čoček a brýlí (19 osob)',
    setup: 'řádková proměnná: korekce, sloupcová: suche_oko',
    design: { goal: 'cat', factorA: 'korekce', factorB: 'suche_oko' },
  },
  chi2: {
    file: 'barva-svetla-hodnoceni.csv', field: 'fotometrie',
    title: 'Hodnocení světla podle teploty chromatičnosti (90 respondentů)',
    setup: 'řádková proměnná: teplota_chromaticnosti, sloupcová: hodnoceni',
    design: { goal: 'cat', factorA: 'teplota_chromaticnosti', factorB: 'hodnoceni' },
  },
  permF: {
    file: 'svetelny-tok-led-dodavatele.csv', field: 'fotometrie',
    title: 'Světelný tok LED modulů od tří dodavatelů (3 × 5)',
    setup: 'skupiny: dodavatel, hodnoty: svetelny_tok_lm',
    design: { goal: 'multi', groupCol: 'dodavatel', valueCol: 'svetelny_tok_lm' },
  },
  anova: {
    file: 'zrakova-ostrost-typ-korekce.csv', field: 'optometrie',
    title: 'Zraková ostrost (logMAR) se třemi typy korekce (3 × 10)',
    setup: 'skupiny: korekce, hodnoty: visus_logMAR',
    design: { goal: 'multi', groupCol: 'korekce', valueCol: 'visus_logMAR' },
  },
  welchanova: {
    file: 'osvetlenost-tri-ucebny.csv', field: 'fotometrie',
    title: 'Osvětlenost lavic ve třech učebnách (3 × 12)',
    setup: 'skupiny: ucebna, hodnoty: osvetlenost_lx',
    design: { goal: 'multi', groupCol: 'ucebna', valueCol: 'osvetlenost_lx' },
  },
  bfanova: {
    manual: true,
    file: 'jas-monitoru-tri-modely.csv', field: 'fotometrie',
    title: 'Jas bílé plochy tří modelů monitorů (3 × 12)',
    setup: 'skupiny: model, hodnoty: jas_cd_m2',
    design: { goal: 'multi', groupCol: 'model', valueCol: 'jas_cd_m2' },
  },
  kruskal: {
    file: 'doba-nabehu-vybojek.csv', field: 'fotometrie',
    title: 'Doba náběhu výbojek na 90 % světelného toku (3 × 12)',
    setup: 'skupiny: typ_vybojky, hodnoty: doba_nabehu_s',
    design: { goal: 'multi', groupCol: 'typ_vybojky', valueCol: 'doba_nabehu_s' },
  },
  permRM: {
    file: 'kontrastni-citlivost-jas.csv', field: 'optometrie',
    title: 'Kontrastní citlivost (logCS) při třech jasech pozadí (7 osob)',
    setup: 'sloupce: jas_3_cd_m2, jas_30_cd_m2, jas_300_cd_m2',
    design: { goal: 'repeated', cols: ['jas_3_cd_m2', 'jas_30_cd_m2', 'jas_300_cd_m2'] },
  },
  rmanova: {
    file: 'amplituda-akomodace-den.csv', field: 'optometrie',
    title: 'Amplituda akomodace ráno, v poledne a večer (12 osob)',
    setup: 'sloupce: rano_D, poledne_D, vecer_D',
    design: { goal: 'repeated', cols: ['rano_D', 'poledne_D', 'vecer_D'] },
  },
  friedman: {
    file: 'hodnoceni-osleni-svitidla.csv', field: 'fotometrie',
    title: 'Hodnocení oslnění čtyř svítidel na stupnici 1–9 (12 pozorovatelů)',
    setup: 'sloupce: svitidlo_1 až svitidlo_4',
    design: { goal: 'repeated', cols: ['svitidlo_1', 'svitidlo_2', 'svitidlo_3', 'svitidlo_4'] },
  },
  anova2: {
    file: 'rychlost-cteni-osvetlenost-vek.csv', field: 'fotometrie',
    title: 'Rychlost čtení podle osvětlenosti a věku (3 × 2, po 4 osobách)',
    setup: 'faktor A: osvetlenost_lx, faktor B: vekova_skupina, hodnoty: rychlost_slov_min',
    design: { goal: 'twoway', factorA: 'osvetlenost_lx', factorB: 'vekova_skupina', valueCol: 'rychlost_slov_min' },
  },
  anova2add: {
    file: 'nitroocni-tlak-tonometry.csv', field: 'optometrie',
    title: 'Nitrooční tlak 8 pacientů třemi tonometry (bez opakování)',
    setup: 'faktor A: tonometr, faktor B: pacient, hodnoty: IOP_mmHg',
    design: { goal: 'twoway', factorA: 'tonometr', factorB: 'pacient', valueCol: 'IOP_mmHg' },
  },
};

// Offline verze (jeden HTML soubor) má obsah vzorových souborů vložený v globalThis.RSTAT_EMBEDDED_EXAMPLES,
// protože z file:// nelze soubory načítat přes fetch.
const embedded = () => globalThis.RSTAT_EMBEDDED_EXAMPLES || null;

export function exampleHref(file) {
  const e = embedded();
  if (e && typeof e[file] === 'string') return URL.createObjectURL(new Blob([e[file]], { type: 'text/csv' }));
  return EXAMPLES_DIR + file;
}

export async function fetchExample(path) {
  const e = embedded();
  const file = path.startsWith(EXAMPLES_DIR) ? path.slice(EXAMPLES_DIR.length) : path;
  if (e && typeof e[file] === 'string') {
    const bytes = new TextEncoder().encode(e[file]);
    return { ok: true, arrayBuffer: async () => bytes.buffer };
  }
  return fetch(path);
}

export const exampleUrl = id => (EXAMPLES[id] ? EXAMPLES_DIR + EXAMPLES[id].file : null);

export const exampleFiles = () => [...new Set(Object.values(EXAMPLES).map(e => e.file))];

const GOAL_NAMES = {
  one: 'Jednovýběrový test', two: 'Dvě nezávislé skupiny', paired: 'Párové srovnání',
  multi: 'Tři a více skupin', repeated: 'Opakovaná měření', twoway: 'Dvoufaktorové srovnání', cat: 'Kategoriální data',
};

export const MANUAL = '; wizard doporučí jinou metodu, tuto zvolte v „Ostatní metody“';

export function examplesReadme() {
  const lines = [
    'RStatistika - vzorové soubory CSV',
    '',
    'Data jsou smyšlená, vytvořená pro vyzkoušení jednotlivých metod (optometrie a fotometrie).',
    'Soubor načtěte v kroku 1, v kroku 2 zvolte cíl a nastavení uvedené níže.',
    'Pokud wizard doporučí jinou metodu, zvolte uvedenou metodu přes tlačítko "Ostatní metody".',
    'Formát: oddělovač středník, desetinná čárka, kódování UTF-8.',
    '',
  ];
  for (const [goal, list] of Object.entries(METHODS)) {
    lines.push(`== ${GOAL_NAMES[goal] || goal} ==`, '');
    for (const m of list) {
      const e = EXAMPLES[m.id];
      if (!e) continue;
      lines.push(`${m.label}`, `  soubor: ${e.file}`, `  obor: ${e.field}`, `  popis: ${e.title}`, `  nastavení: ${e.setup}${e.manual ? MANUAL : ''}`, '');
    }
  }
  return lines.join('\r\n');
}
