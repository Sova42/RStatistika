import { parseCSV, toDataset, transposeRows } from './csv.js';
import { summary } from './stats/descriptive.js';
import { analyze, suggestMethods } from './wizard.js';
import { renderReportBody, renderProtocol, fmtP } from './protocol.js';
import { extractSamples } from './samples.js';
import { renderCharts } from './charts.js';
import { renderPostHoc } from './stats/posthoc.js';
import { feasibleGoals, REQUIREMENTS, requirementExample } from './structure.js';
import { exampleHref } from './examples.js';
import { VERSION } from './version.js';

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

const $ = id => document.getElementById(id);
if ($('app-version')) $('app-version').textContent = `Verze ${VERSION}.`;
const fmt = v => (Number.isFinite(v) ? v.toLocaleString('cs-CZ', { maximumFractionDigits: 4 }) : '-');
let ds = null, fileName = '', lastReport = null, lastExtra = '', printFrame = null;
let userMethod = null, othersOpen = false, suggestion = null, colInputs = [];
let rawRows = null, orientation = 'rows';
const PREVIEW_COLS = 5;

const GOAL_HINTS = {
  describe: 'Jen popíše data: počet, průměr, směrodatnou odchylku a kvartily. Nic netestuje.',
  one: 'Porovná průměr (nebo medián) jednoho souboru s danou referenční hodnotou μ0, např. s normou nebo hodnotou z literatury. Stačí jeden číselný sloupec.',
  two: 'Porovná dva nezávislé soubory (např. mladí × starší). Data musí být v „dlouhém“ formátu: jeden sloupec s hodnotami a jeden se značkou skupiny (právě 2 různé značky).',
  paired: 'Porovná dvě měření téhož subjektu (např. ráno × večer). Každý řádek je jedna osoba, obě měření jsou ve dvou číselných sloupcích.',
  multi: 'Porovná tři a více nezávislých skupin. Jeden sloupec s hodnotami a jeden se značkou skupiny (alespoň 3 různé značky).',
  repeated: 'Porovná tři a více měření téhož subjektu (např. čas 1, čas 2, čas 3). Každý řádek je jedna osoba, každé měření je samostatný číselný sloupec.',
  cat: 'Posoudí, zda spolu souvisejí dvě kategoriální proměnné (např. typ korekce a výskyt suchého oka). Každý řádek je jeden subjekt, oba sloupce obsahují značky kategorií; aplikace z nich sestaví kontingenční tabulku.',
  twoway: 'Posuzuje vliv dvou faktorů (např. věková skupina a osvětlení) a jejich interakce na jedno číselné měření. Data v dlouhém formátu: sloupec s hodnotami a dva sloupce se značkami faktorů; měření musí být v každé kombinaci úrovní.',
};

function fillSelect(sel, cols) {
  sel.innerHTML = cols.map(c => `<option></option>`).join('');
  [...sel.options].forEach((o, i) => { o.value = cols[i].name; o.textContent = cols[i].name; });
}

function fillColumnChoices(numeric) {
  const list = $('cols-list');
  list.textContent = '';
  colInputs = [];
  numeric.forEach((c, i) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = c.name;
    input.checked = i < 3;
    input.addEventListener('change', () => { userMethod = null; refreshMethods(); });
    label.append(input, ` ${c.name}`);
    list.append(label);
    colInputs.push(input);
  });
}

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function renderPreviewGoals() {
  const box = $('preview-goals');
  box.textContent = '';
  if (!ds) { box.hidden = true; return; }
  const goals = feasibleGoals(ds);
  const ok = goals.filter(g => g.ok), no = goals.filter(g => !g.ok);
  box.append(el('p', 'Co lze s tímto souborem vyhodnotit (cíl zvolíte v kroku 2):', 'goals-title'));
  const ul = el('ul', undefined, 'goals-list');
  for (const g of ok) {
    const li = el('li', undefined, 'goal-ok');
    li.append(el('b', g.name), `: ${g.text}.`);
    ul.append(li);
  }
  box.append(ul);
  if (no.length) {
    box.append(el('p', 'Nelze bez úpravy souboru:', 'goals-title'));
    const ul2 = el('ul', undefined, 'goals-list');
    for (const g of no) {
      const li = el('li', undefined, 'goal-no');
      li.append(el('b', g.name), `: ${g.text}.`);
      ul2.append(li);
    }
    box.append(ul2);
    box.append(el('p', 'Potřebnou strukturu souboru pro nedostupný cíl uvidíte v kroku 2 po jeho zvolení.', 'hint'));
  }
  box.hidden = false;
}

function applySuggestedColumns() {
  if (!ds) return;
  const g = feasibleGoals(ds).find(x => x.goal === $('goal').value);
  const d = g && g.ok && g.design;
  if (!d) return;
  for (const [key, id] of [['valueCol', 'value'], ['groupCol', 'group'], ['col2', 'col2'], ['factorA', 'fa'], ['factorB', 'fb']]) {
    if (d[key] !== undefined) $(id).value = d[key];
  }
  if (d.cols) colInputs.forEach(i => { i.checked = d.cols.includes(i.value); });
}

function updateStructureHint() {
  const box = $('goal-structure');
  box.textContent = '';
  const goal = $('goal').value;
  const g = ds ? feasibleGoals(ds).find(x => x.goal === goal) : null;
  if (!g || g.ok) { box.hidden = true; return; }
  const req = REQUIREMENTS[goal];
  box.append(el('p', `Načtený soubor neodpovídá cíli „${g.name}“: ${g.text}.`, 'structure-title'));
  box.append(el('p', `Potřebná struktura: ${req.text}`));
  box.append(el('p', 'Příklad souboru (první řádek je hlavička, oddělovač středník):'));
  box.append(el('pre', req.sample.join('\n'), 'structure-sample'));
  const file = requirementExample(goal);
  if (file) {
    const p = el('p');
    const a = el('a', file);
    a.href = exampleHref(file);
    a.download = file;
    p.append('Vzorový soubor ke stažení: ', a);
    box.append(p);
  }
  const alt = feasibleGoals(ds).filter(x => x.ok && x.goal !== 'describe').map(x => `„${x.name}“`);
  if (alt.length) box.append(el('p', `S tímto souborem lze zvolit: ${alt.join(', ')}.`, 'hint'));
  box.hidden = false;
}

function updateVisibility() {
  const g = $('goal').value;
  $('row-value').hidden = !['one', 'two', 'paired', 'multi', 'twoway'].includes(g);
  const cat = g === 'cat';
  $('lbl-fa').textContent = cat ? 'Řádková proměnná (první kategoriální sloupec)' : 'Faktor A (první skupinová proměnná)';
  $('lbl-fb').textContent = cat ? 'Sloupcová proměnná (druhý kategoriální sloupec)' : 'Faktor B (druhá skupinová proměnná)';
  $('hint-fa').textContent = cat ? 'Sloupec s kategoriemi první proměnné (např. typ korekce).' : 'Sloupec se značkou první skupinové proměnné (např. věková skupina).';
  $('hint-fb').textContent = cat ? 'Sloupec s kategoriemi druhé proměnné (např. suché oko ano/ne).' : 'Sloupec se značkou druhé skupinové proměnné (např. osvětlení). Potřebujete měření v každé kombinaci A × B, ideálně více než jedno.';
  $('lbl-value').textContent = g === 'paired' ? 'První měření' : g === 'twoway' ? 'Sloupec s hodnotami (měřená veličina)' : 'Sloupec s hodnotami';
  $('row-mu0').hidden = g !== 'one';
  $('row-group').hidden = !(g === 'two' || g === 'multi');
  $('row-col2').hidden = g !== 'paired';
  $('row-cols').hidden = g !== 'repeated';
  $('row-fa').hidden = g !== 'twoway' && !cat;
  $('row-fb').hidden = g !== 'twoway' && !cat;
  $('alpha').parentElement.hidden = g === 'describe';
  $('goal-hint').textContent = GOAL_HINTS[g] || '';
  updateStructureHint();
}

function designFromForm() {
  return {
    goal: $('goal').value, valueCol: $('value').value, groupCol: $('group').value,
    col2: $('col2').value, alpha: Number($('alpha').value) || 0.05,
    mu0: $('mu0').value, cols: colInputs.filter(i => i.checked).map(i => i.value),
    factorA: $('fa').value, factorB: $('fb').value,
  };
}

function tag(text, cls) {
  const s = document.createElement('span');
  s.className = `method-tag ${cls}`;
  s.textContent = text;
  return s;
}

function setPlan(text, isError = false) {
  const p = $('plan');
  p.textContent = text;
  p.className = isError ? 'plan plan-error' : 'plan';
}

function updatePlan() {
  if (!suggestion || !suggestion.options.length) return;
  const rec = suggestion.options.find(o => o.recommended);
  const chosen = suggestion.options.find(o => o.id === userMethod) || rec;
  let text = chosen === rec
    ? `Bude použita doporučená metoda: ${rec.label}.`
    : `Bude použita vaše volba: ${chosen.label} (doporučená byla: ${rec.label}).`;
  if (chosen !== rec && chosen.note) text += ` Pozor: ${chosen.note}`;
  if (!othersOpen) text += ' Jinou metodu můžete zvolit tlačítkem „Ostatní metody“.';
  setPlan(text);
}

const goalFitsLoaded = goal => !!feasibleGoals(ds).find(x => x.goal === goal)?.ok;

function refreshMethods() {
  const box = $('method-box'), list = $('method-list'), others = $('others');
  list.textContent = '';
  suggestion = null;
  if (!ds) { box.hidden = true; others.hidden = true; setPlan(''); return; }
  if ($('goal').value === 'describe') {
    box.hidden = true; others.hidden = true;
    setPlan('Po kliknutí na „Vyhodnotit“ se zobrazí popisné statistiky všech číselných sloupců. Žádný test se neprovádí.');
    return;
  }
  if ($('goal').value === 'one' && goalFitsLoaded('one')) {
    // Prázdné nebo rozepsané μ0 (např. „-“ nebo „0,“ při psaní) není chyba, jen čeká na dopsání.
    const mu0 = $('mu0').value.trim();
    if (mu0 === '' || /^[-+]?\d*[,.]?$/.test(mu0) && !/\d$/.test(mu0)) {
      box.hidden = true; others.hidden = true;
      setPlan('Zadejte referenční hodnotu μ0 (např. normu nebo hodnotu z literatury), aplikace pak navrhne metodu.');
      return;
    }
    if (!Number.isFinite(Number(mu0.replace(',', '.')))) {
      box.hidden = true; others.hidden = true;
      setPlan(`Referenční hodnota μ0 „${mu0}“ není číslo. Zadejte ji např. jako -0,25 nebo 1000.`, true);
      return;
    }
  }
  let s;
  try { s = suggestMethods(ds, designFromForm()); } catch (e) {
    box.hidden = true; others.hidden = true;
    const g = feasibleGoals(ds).find(x => x.goal === $('goal').value);
    setPlan(g && !g.ok
      ? `Tento cíl nelze s načteným souborem provést: ${g.text}. Potřebnou strukturu souboru a vzorový soubor najdete výše. (${e.message})`
      : `${e.message} Zkontrolujte výběr sloupců výše.`, true);
    return;
  }
  suggestion = s;
  if (!s.options.some(o => o.id === userMethod)) userMethod = null;
  const chosenId = userMethod || s.auto;
  others.hidden = false;
  box.hidden = !othersOpen;
  for (const o of s.options) {
    const label = document.createElement('label');
    label.className = 'method-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'method';
    input.value = o.id;
    input.checked = o.id === chosenId;
    input.addEventListener('change', () => { userMethod = o.recommended ? null : o.id; updatePlan(); });
    const name = document.createElement('b');
    name.textContent = o.label;
    label.append(input, ' ', name);
    if (o.recommended) label.append(tag('doporučeno', 'method-reco'));
    else if (o.status === 'caution') label.append(tag('s výhradou', 'method-caution'));
    const desc = document.createElement('small');
    desc.textContent = o.desc;
    label.append(document.createElement('br'), desc);
    if (o.note) {
      const note = document.createElement('small');
      note.className = 'method-note';
      note.textContent = o.note;
      label.append(document.createElement('br'), note);
    }
    list.append(label);
  }
  updatePlan();
}

function setOthers(open) {
  othersOpen = open;
  if (!open) userMethod = null;
  $('others').textContent = open ? 'Skrýt ostatní metody' : 'Ostatní metody';
  $('others').setAttribute('aria-expanded', String(open));
  refreshMethods();
}

function resultHint(r) {
  if (!r.result) return 'Tabulka ukazuje popisné statistiky. Chcete-li porovnávat skupiny, vraťte se do kroku 2 a zvolte jiný cíl analýzy.';
  if (r.result.bf10 !== undefined) {
    return `Bayesův faktor BF10 = ${fmt(r.result.bf10)}: ${r.result.interpretation}. BF10 nad 3 podporuje rozdíl, pod 1/3 shodu, mezi tím data nerozhodují. Na rozdíl od p-hodnoty umí Bayesův faktor doložit i shodu. Před interpretací si přečtěte „Kontrolu předpokladů“ a „Poznámky“.`;
  }
  const p = r.result.p;
  if (!Number.isFinite(p)) {
    return `Výsledek je rozepsán v tabulce ANOVA: u faktoru A, faktoru B a jejich interakce porovnejte p-hodnotu s α. Je-li interakce významná, hlavní efekty interpretujte opatrně, protože vliv jednoho faktoru závisí na druhém.${r.postHoc ? ' Které úrovně se liší, ukazuje post-hoc srovnání níže.' : ''} Přečtěte si také „Kontrolu předpokladů“ a „Upozornění“.`;
  }
  const parts = [`p = ${fmtP(p)} ${r.significant ? 'je menší než' : 'není menší než'} zvolené α = ${fmt(r.alpha)}.`];
  if (r.goal === 'cat') parts.push(r.significant
    ? 'Data jsou v rozporu s hypotézou, že proměnné spolu nesouvisejí. O síle souvislosti vypovídá Cramérovo V, u tabulky 2 × 2 poměr šancí.'
    : 'Souvislost se nepodařilo prokázat. Neznamená to, že neexistuje, zejména při malém počtu subjektů.');
  else parts.push(r.significant
    ? 'Data jsou v rozporu s hypotézou, že rozdíl neexistuje. Neříká to nic o tom, zda je rozdíl prakticky významný: posuďte velikost efektu a grafy.'
    : 'Rozdíl se nepodařilo prokázat. Neznamená to, že neexistuje, zejména u malých vzorků.');
  if (r.postHoc) parts.push(r.goal === 'cat' ? 'Které kombinace se vyskytují častěji nebo méně často, než odpovídá nezávislosti, ukazuje post-hoc srovnání buněk níže.' : 'Které dvojice se liší, ukazuje post-hoc srovnání níže.');
  parts.push('Před interpretací si přečtěte „Kontrolu předpokladů“ a „Upozornění“. Protokol můžete stáhnout nebo uložit jako PDF.');
  return parts.join(' ');
}

function buildProtocol() {
  const name = orientation === 'cols' ? `${fileName} (data ve sloupcích, převedena na řádky)` : fileName;
  return renderProtocol(lastReport, { fileName: name, date: new Date().toLocaleString('cs-CZ'), extraHtml: lastExtra });
}

const ORIENT_HINTS = {
  rows: 'Po řádcích: každý řádek je jeden subjekt (např. pacient) a jeho měření jsou vedle sebe ve sloupcích. S touto organizací aplikace pracuje, data se nepřevádějí.',
  cols: 'Ve sloupci: každý sloupec je jeden subjekt (např. pacient) a jeho měření jsou pod sebou. Data byla automaticky převedena na organizaci po řádcích (řádky ↔ sloupce), přehled výše i cíle níže odpovídají převedeným datům.',
};

function setOrientation(o) {
  orientation = o;
  for (const b of document.querySelectorAll('#orient-row [data-orient]')) b.setAttribute('aria-checked', String(b.dataset.orient === o));
  $('orient-hint').textContent = ORIENT_HINTS[o];
}

for (const b of document.querySelectorAll('#orient-row [data-orient]')) {
  b.addEventListener('click', () => {
    if (b.dataset.orient === orientation) return;
    setOrientation(b.dataset.orient);
    if (rawRows) loadDataset();
  });
  b.addEventListener('keydown', ev => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
    ev.preventDefault();
    const other = document.querySelector(`#orient-row [data-orient="${orientation === 'rows' ? 'cols' : 'rows'}"]`);
    other.focus();
    other.click();
  });
}

$('file').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  if (!f) return;
  fileName = f.name;
  rawRows = parseCSV(await f.text());
  setOrientation('rows');
  $('orient-row').hidden = false;
  loadDataset();
});

function loadDataset() {
  ds = toDataset(orientation === 'cols' ? transposeRows(rawRows) : rawRows);
  const numeric = ds.columns.filter(c => c.type === 'numeric');
  const head = ['name', 'n', 'missing', 'mean', 'sd', 'min', 'q1', 'median', 'q3', 'max'];
  // Po převodu ze sloupců může vzniknout mnoho sloupců: přehled pak ukáže jen několik prvních.
  const shown = orientation === 'cols' ? numeric.slice(0, PREVIEW_COLS) : numeric;
  const cells = [head, ...shown.map(c => { const s = { name: c.name, ...summary(c.values) }; return head.map(h => (h === 'name' ? s.name : fmt(s[h]))); })];
  const widths = head.map((_, j) => Math.max(...cells.map(r => r[j].length)));
  const note = orientation === 'cols' ? ' (po převodu ze sloupců na řádky)' : '';
  const rest = numeric.length - shown.length;
  $('preview').textContent = `Řádků: ${ds.nRows}, sloupců: ${ds.columns.length}${note}\n\n` +
    cells.map(r => r.map((v, j) => (j === 0 ? v.padEnd(widths[j]) : v.padStart(widths[j]))).join('  ')).join('\n') +
    (rest > 0 ? `\n… další číselné sloupce neuvedeny: ${rest}` : '');
  $('preview-hint').hidden = false;
  renderPreviewGoals();
  fillSelect($('value'), numeric);
  fillSelect($('col2'), numeric);
  fillSelect($('group'), ds.columns);
  fillSelect($('fa'), ds.columns);
  fillSelect($('fb'), ds.columns);
  fillColumnChoices(numeric);
  if (numeric.length > 1) $('col2').selectedIndex = 1;
  if (ds.columns.length > 1) $('fb').selectedIndex = 1;
  $('step-setup').hidden = false;
  $('step-result').hidden = true;
  userMethod = null;
  othersOpen = false;
  $('others').textContent = 'Ostatní metody';
  $('others').setAttribute('aria-expanded', 'false');
  applySuggestedColumns();
  updateVisibility();
  refreshMethods();
}

for (const id of ['goal', 'value', 'group', 'col2', 'fa', 'fb']) {
  $(id).addEventListener('change', () => {
    if (id === 'goal') { applySuggestedColumns(); updateVisibility(); }
    userMethod = null;
    refreshMethods();
  });
}
$('alpha').addEventListener('input', refreshMethods);
$('mu0').addEventListener('input', () => { userMethod = null; refreshMethods(); });
$('others').addEventListener('click', () => setOthers(!othersOpen));

$('run').addEventListener('click', () => {
  $('step-result').hidden = false;
  $('error').textContent = '';
  $('result-hint').textContent = '';
  $('report').innerHTML = '';
  $('download').hidden = true;
  $('pdf').hidden = true;
  try {
    const design = designFromForm();
    if (design.goal !== 'describe' && userMethod) design.method = userMethod;
    lastReport = analyze(ds, design);
    lastExtra = renderPostHoc(lastReport) + renderCharts(extractSamples(ds, design));
    $('report').innerHTML = renderReportBody(lastReport) + lastExtra;
    $('result-hint').textContent = resultHint(lastReport);
    $('download').hidden = false;
    $('pdf').hidden = false;
  } catch (e) {
    $('error').textContent = `${e.message} Zkontrolujte výběr sloupců a metody v kroku 2.`;
  }
});

$('download').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buildProtocol()], { type: 'text/html' }));
  a.download = 'protokol.html';
  a.click();
  URL.revokeObjectURL(a.href);
});

$('pdf').addEventListener('click', () => {
  if (printFrame) printFrame.remove();
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.onload = () => {
    const w = frame.contentWindow;
    const base = fileName.replace(/\.[^.]+$/, '') || 'protokol';
    w.document.title = `Protokol ${base}`;
    w.addEventListener('afterprint', () => { frame.remove(); if (printFrame === frame) printFrame = null; });
    w.focus();
    w.print();
  };
  frame.srcdoc = buildProtocol();
  printFrame = frame;
  document.body.appendChild(frame);
});
