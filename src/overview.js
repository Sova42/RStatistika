import { METHODS } from './methods.js';
import { EXAMPLES, EXAMPLES_ZIP, exampleHref, fetchExample, exampleFiles, examplesReadme, EXAMPLES_DIR, MANUAL } from './examples.js';

export const OFFLINE_ZIP = 'RStatistika-offline.zip';
import { makeZip } from './zip.js';

const GOALS = {
  one: 'Jednovýběrový test',
  two: 'Dvě nezávislé skupiny',
  paired: 'Párové srovnání',
  multi: 'Tři a více skupin',
  repeated: 'Opakovaná měření',
  twoway: 'Dvoufaktorové srovnání',
  cat: 'Kategoriální data',
};

const SIZE = {
  small: { title: 'Malé vzorky (n < 10)', note: 'U malých vzorků nelze spolehlivě ověřit normalitu, proto aplikace doporučuje přesné permutační testy.' },
  large: { title: 'Větší vzorky (n ≥ 10)', note: 'Od n ≥ 10 aplikace ověřuje normalitu (Shapiro-Wilk) a shodu rozptylů (Levene) a podle nich volí metodu.' },
};

const INFO = {
  perm1: ['small', 'Jeden číselný sloupec, referenční hodnota μ0.', 'Bez předpokladu normality; přesná p-hodnota (náhodné změny znaménka odchylek).'],
  t1: ['large', 'Přibližná normalita dat.', 'Porovná průměr s μ0; citlivý na odlehlé hodnoty.'],
  wilcoxon1: ['large', 'Souměrné rozdělení kolem mediánu.', 'Neparametrický, pracuje s pořadím odchylek od μ0; potřebuje alespoň 6 nenulových odchylek.'],
  perm2: ['small', 'Dvě skupiny (právě 2 značky).', 'Bez předpokladu normality; přesná p-hodnota z rozdílu průměrů.'],
  welch: ['large', 'Přibližná normalita v obou skupinách.', 'Nevyžaduje shodu rozptylů; výchozí volba při normálních datech.'],
  student: ['large', 'Normalita a shodné rozptyly.', 'Klasický t-test; při nestejných rozptylech je vhodnější Welchův.'],
  mannwhitney: ['large', 'Dvě nezávislé skupiny, pořadí hodnot.', 'Neparametrický; odolný vůči odlehlým hodnotám a nenormalitě.'],
  permpaired: ['small', 'Dva číselné sloupce, jeden řádek = jeden subjekt.', 'Bez předpokladu normality; přesná p-hodnota z náhodných změn znaménka rozdílů.'],
  pairedt: ['large', 'Přibližná normalita rozdílů.', 'Testuje průměr rozdílů párů.'],
  wilcoxon: ['large', 'Souměrné rozdělení rozdílů.', 'Neparametrický; pracuje s pořadím absolutních rozdílů.'],
  permF: ['small', 'Tři a více skupin.', 'Bez předpokladu tvaru rozdělení; přesná p-hodnota; post-hoc párové permutační testy s Holmovou korekcí.'],
  anova: ['large', 'Normalita a shodné rozptyly.', 'Klasická jednofaktorová ANOVA (Fisher); post-hoc srovnání po významném výsledku.'],
  welchanova: ['large', 'Přibližná normalita; rozptyly smí být nestejné.', 'Použije se při zamítnutí shody rozptylů Levenovým testem.'],
  bfanova: ['large', 'Přibližná normalita; rozptyly smí být nestejné.', 'Robustní alternativa Welchovy ANOVA.'],
  kruskal: ['large', 'Pořadí hodnot; nezávislé skupiny.', 'Neparametrická obdoba ANOVA; post-hoc Dunnův test s Holmovou korekcí.'],
  permRM: ['small', 'Tři a více měření téhož subjektu, úplné řádky.', 'Bez předpokladu normality a sféricity; přesná p-hodnota.'],
  rmanova: ['large', 'Přibližná normalita reziduí.', 'Greenhouse-Geisserova korekce při porušení sféricity.'],
  friedman: ['large', 'Pořadí v rámci každého subjektu.', 'Neparametrická obdoba RM-ANOVA.'],
  boot1: ['large', 'Jeden číselný sloupec, alespoň 8 hodnot, μ0.', 'Interval spolehlivosti průměru a p-hodnota převzorkováním; bez předpokladu normality.'],
  boot2: ['large', 'Dvě skupiny, alespoň 8 měření v každé.', 'Interval spolehlivosti rozdílu průměrů a p-hodnota převzorkováním; bez předpokladu normality.'],
  bootpaired: ['large', 'Dva číselné sloupce, alespoň 8 párů.', 'Interval spolehlivosti průměru rozdílů a p-hodnota převzorkováním.'],
  bayes1: ['small', 'Jeden číselný sloupec, μ0; přibližná normalita.', 'Bayesův faktor BF10: síla dokladu pro rozdíl i pro shodu; vhodný i pro malé vzorky.'],
  bayes2: ['small', 'Dvě skupiny; přibližná normalita, shodné rozptyly.', 'Bayesův faktor BF10 pro rozdíl průměrů; vhodný i pro malé vzorky.'],
  bayespaired: ['small', 'Dva číselné sloupce, jeden řádek = jeden subjekt.', 'Bayesův faktor BF10 pro průměr rozdílů; vhodný i pro malé vzorky.'],
  fisher: ['small', 'Dva kategoriální sloupce se 2 kategoriemi (tabulka 2 × 2).', 'Přesná p-hodnota, poměr šancí; vhodný při očekávaných četnostech pod 5.'],
  chi2: ['large', 'Dva kategoriální sloupce; očekávané četnosti alespoň 5.', 'Kontingenční tabulka libovolné velikosti, Cramérovo V; u 2 × 2 s Yatesovou opravou; post-hoc upravená rezidua.'],
  anova2: ['large', 'Měření v každé kombinaci A × B (alespoň 2 v buňce), normální rezidua, shodné rozptyly.', 'Hlavní efekty a interakce, součty čtverců typu III; post-hoc Tukey HSD (při významné interakci jednoduché efekty).'],
  anova2add: ['large', 'Dva faktory; stačí 1 měření v buňce. Interakce se nepředpokládá.', 'Model bez interakce; použije se, když buňky nejsou opakované; post-hoc Tukey HSD.'],
};

function cell(tr, text, tag = 'td') {
  const c = document.createElement(tag);
  c.textContent = text;
  tr.append(c);
}

function methodCell(tr, m) {
  const td = document.createElement('td');
  const ex = EXAMPLES[m.id];
  if (!ex) {
    td.textContent = m.label;
    tr.append(td);
    return;
  }
  const a = document.createElement('a');
  a.href = exampleHref(ex.file);
  a.download = ex.file;
  a.textContent = m.label;
  a.title = `Stáhnout vzorový soubor ${ex.file}`;
  const info = document.createElement('small');
  info.className = 'example-info';
  info.textContent = `Příklad (${ex.field}): ${ex.title}. Nastavení: ${ex.setup}${ex.manual ? MANUAL : ''}.`;
  td.append(a, info);
  tr.append(td);
}

export async function downloadExamplesZip(fetchFn = fetchExample) {
  const files = [{ name: 'PRIKLADY.txt', data: examplesReadme() }];
  for (const f of exampleFiles()) {
    const res = await fetchFn(EXAMPLES_DIR + f);
    if (!res.ok) throw new Error(`Soubor ${f} se nepodařilo načíst.`);
    files.push({ name: f, data: new Uint8Array(await res.arrayBuffer()) });
  }
  return makeZip(files);
}

function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function offlineButton() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'offline-btn';
  btn.textContent = 'Stáhnout offline verzi';
  btn.title = 'ZIP s aplikací v jednom souboru HTML, která funguje bez internetu a bez instalace';
  // Běžné stažení prohlížečem (ne fetch): funguje i tam, kde bezpečnostní software kontroluje soubory ZIP.
  btn.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = OFFLINE_ZIP;
    a.download = OFFLINE_ZIP;
    document.body.append(a);
    a.click();
    a.remove();
  });
  return btn;
}

function zipButton() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'examples-zip';
  btn.textContent = 'Stáhnout všechny příklady (ZIP)';
  const status = document.createElement('span');
  status.className = 'hint';
  status.setAttribute('role', 'status');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    status.textContent = '';
    try {
      saveBlob(new Blob([await downloadExamplesZip()], { type: 'application/zip' }), EXAMPLES_ZIP);
    } catch (e) {
      status.textContent = `Stažení se nepodařilo: ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  });
  const row = document.createElement('p');
  row.className = 'file-row';
  row.append(btn, status);
  return row;
}

function buildTable(group) {
  const table = document.createElement('table');
  table.className = 'overview-table';
  const head = document.createElement('tr');
  ['Úloha', 'Metoda', 'Požadavky', 'Vlastnosti'].forEach(h => cell(head, h, 'th'));
  const thead = document.createElement('thead');
  thead.append(head);
  const tbody = document.createElement('tbody');
  for (const [goal, list] of Object.entries(METHODS)) {
    for (const m of list) {
      const info = INFO[m.id];
      if (!info || info[0] !== group) continue;
      const tr = document.createElement('tr');
      cell(tr, GOALS[goal] || goal);
      methodCell(tr, m);
      cell(tr, info[1]);
      cell(tr, info[2]);
      tbody.append(tr);
    }
  }
  table.append(thead, tbody);
  return table;
}

export function buildOverview() {
  const box = document.createElement('section');
  box.id = 'overview';
  box.hidden = true;
  const h = document.createElement('h3');
  h.textContent = 'Přehled implementovaných metod';
  const intro = document.createElement('p');
  intro.className = 'hint';
  intro.textContent = 'Název metody je odkaz na vzorový soubor CSV z optometrie nebo fotometrie, na kterém lze metodu vyzkoušet. Soubor stáhněte, načtěte v kroku 1 a v kroku 2 zvolte nastavení uvedené pod názvem metody. Všechny příklady i s popisem nastavení stáhnete najednou tlačítkem níže.';
  box.append(h, intro, zipButton());
  for (const g of ['small', 'large']) {
    const h4 = document.createElement('h4');
    h4.textContent = SIZE[g].title;
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = SIZE[g].note;
    const wrap = document.createElement('div');
    wrap.className = 'overview-scroll';
    wrap.append(buildTable(g));
    box.append(h4, p, wrap);
  }
  const foot = document.createElement('p');
  foot.className = 'hint';
  foot.textContent = 'Každou metodu lze po načtení dat zvolit ručně v kroku 2 přes „Ostatní metody“; aplikace u nevhodné volby upozorní.';
  box.append(foot);
  return box;
}

export function initOverview() {
  const file = document.getElementById('file');
  if (!file) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'overview-btn';
  btn.textContent = 'Přehled metod';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'overview');
  const box = buildOverview();
  const row = document.createElement('div');
  row.className = 'file-row';
  file.parentNode.insertBefore(row, file);
  row.append(file, btn);
  if (!globalThis.RSTAT_OFFLINE) row.append(offlineButton());
  row.after(box);
  btn.addEventListener('click', () => {
    box.hidden = !box.hidden;
    btn.setAttribute('aria-expanded', String(!box.hidden));
    btn.textContent = box.hidden ? 'Přehled metod' : 'Skrýt přehled metod';
  });
  file.addEventListener('change', () => {
    if (file.files && file.files.length) { btn.hidden = true; box.hidden = true; }
    else { btn.hidden = false; }
  });
}

if (typeof document !== 'undefined') initOverview();
