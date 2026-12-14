# Vývojová dokumentace

## Architektura

Aplikace je statická, bez sestavovacího kroku a bez závislostí. Kód jsou ES moduly. Statistická vrstva (`src/stats/`, `src/wizard.js`, `src/methods.js`, `src/structure.js`, `src/examples.js`, `src/zip.js`, `src/protocol.js`, `src/charts.js`, `src/samples.js`, `src/csv.js`) nepoužívá DOM, a proto ji lze testovat v Node.js. S DOM pracuje jen `src/app.js` a `src/overview.js` (přehled metod).

## Tok dat

1. `app.js` načte soubor a zavolá `parseCSV` a `toDataset` (`csv.js`). Výsledkem je `{ decimal, nRows, columns: [{ name, type, values, missing }] }`.
2. Uživatel vybere cíl, sloupce a hladinu α. Dohromady tvoří objekt `design`:

   | `goal` | Další položky `design` |
   |---|---|
   | `describe` | žádné |
   | `one` | `valueCol`, `mu0` (číslo nebo text s desetinnou čárkou) |
   | `two`, `multi` | `valueCol`, `groupCol` |
   | `paired` | `valueCol`, `col2` |
   | `repeated` | `cols` (pole alespoň 3 sloupců) |
   | `twoway` | `valueCol`, `factorA`, `factorB` |
   | `cat` | `factorA` (řádky), `factorB` (sloupce) |

   Volitelně `alpha` (výchozí 0,05) a `method` (id metody z `METHODS` v `methods.js`, bez ní se použije doporučená).
   Po načtení souboru `feasibleGoals(ds)` (`structure.js`) určí, které cíle soubor umožňuje, a navrhne pro ně sloupce (`design`). Rozhraní je předvyplní po volbě cíle; u neproveditelného cíle zobrazí strukturu z `REQUIREMENTS`.
3. Po výběru sloupců `suggestMethods(ds, design)` vrátí `{ auto, options }`: doporučenou metodu a seznam metod se stavem `recommended`, `suitable` nebo `caution` a poznámkou. Rozhraní z něj sestaví nabídku „Ostatní metody“.
4. `analyze(ds, design)` (`wizard.js`) vrátí objekt `report` se skupinami, kontrolami předpokladů, upozorněními, doporučenou metodou, výsledkem a případně položkami `postHoc` a `tables`.
5. `renderReportBody(report)` (`protocol.js`) vytvoří HTML výsledku. K němu `app.js` přidá `renderPostHoc(report)` a `renderCharts(extractSamples(ds, design))`.
6. Tlačítko pro stažení zavolá `renderProtocol` a vloží tabulku post-hoc a grafy (parametr `extraHtml`) před závěrečnou čáru. Texty z dat jsou vždy escapované. Tlačítko „Uložit jako PDF“ vloží protokol do skrytého `iframe` a vyvolá tisk prohlížeče.

## Struktura objektu report

```
{ goal, goalLabel, alpha,
  groups: [{ name, n, missing, mean, sd, min, q1, median, q3, max }],
  checks: [{ name, status: 'pass'|'fail'|'skipped'|'info', text, rows? }],
  warnings: [string], notes: [string],
  recommendation: { method, reason },
  methodChoice?: { chosen, recommended, byUser },
  result: { method, p?, n?, statistic?, pOneSided?, exact?, permutations?, effect?, reference? },
  postHoc?: PostHoc | [PostHoc],   // pole u dvoufaktorové ANOVA (jedna tabulka na faktor)
  // PostHoc = { method, alpha, reason, title?, pLabel?,
  //   rows: [{ a, b, diff, p, pRaw?, lo?, hi?, slice? }], diffLabel?, sliceLabel?   // srovnání dvojic
  //   nebo cells: [{ row, col, observed, expected, residual, p }], rowLabel, colLabel }  // buňky tabulky
  tables?: [{ title, head: [string], rows: [[...]] }],
  summary?: string,
  significant }
```

Dvoufaktorová ANOVA nemá jednu p-hodnotu: výsledek je v `tables` (tabulka ANOVA a průměry v buňkách), slovní shrnutí v `summary` a `significant` je pravda, pokud je významný alespoň jeden člen modelu.

## Testy

`npm test` spustí `node --test test/`. Soubory jsou rozdělené podle témat:

| Soubor | Obsah |
|---|---|
| `stats.test.js` | CSV, popisná statistika, t-testy, Mann-Whitney, ANOVA |
| `assumptions.test.js` | χ² rozdělení, Shapiro-Wilk, Levene, Kruskal-Wallis, permutační test |
| `wizard.test.js` | Q-test, exaktní testy, wizard a protokol na příkladech z MM_1.9 a MM_1.10 |
| `charts.test.js` | SVG grafy a výběr dat pro grafy |
| `posthoc.test.js` | Tukey, Games-Howell, Welchova ANOVA, párové permutační testy, post-hoc dvoufaktorové ANOVA a kontingenční tabulky, napojení na wizard |
| `dunn.test.js` | Dunnův test, Holmova korekce a větev Kruskal-Wallis |
| `methods.test.js` | nabídka metod, doporučení, výhrady a volba metody uživatelem |
| `variants.test.js` | Studentův t-test, Brown-Forsytheova ANOVA, Wilcoxonův test a jejich zapojení do wizardu |
| `models.test.js` | jednovýběrový t-test, RM-ANOVA, Friedman, permutační test pro opakovaná měření, dvoufaktorová ANOVA |
| `goals.test.js` | cíle `one`, `repeated` a `twoway` ve wizardu včetně chybných vstupů |
| `examples.test.js` | každá metoda má vzorový soubor, wizard ji na něm nabídne bez výhrady, soubory jsou v cache `sw.js` |
| `structure.test.js` | rozbor struktury souboru, proveditelné cíle, navržené sloupce |
| `offline.test.js` | sestavení offline verze: převod modulů, bundle, jeden HTML soubor, ZIP |
| `newmethods.test.js` | Fisher, χ², bootstrap, Bayesův faktor a cíl `cat` ve wizardu |
| `zip.test.js` | CRC32, zápis ZIP a balíček příkladů |
| `print.test.js` | protokol pro tisk do PDF (A4) a vkládání `extraHtml` |

Referenční hodnoty jsou v testech zapsané jako čísla s komentářem, ze kterého nástroje pocházejí. Při přidání metody je dobré spočítat referenci nezávisle (SciPy, statsmodels, R) a přidat i příklad z podkladů, pokud existuje.

CI (`.github/workflows/ci.yml`) spouští `npm test` a sestavení offline verze na Ubuntu a Windows v Node.js 22, 24 a 26 při každém pushi a pull requestu. Nasazení (`pages.yml`) běží v Node.js 24. `npm test` používá vzor `"test/*.test.js"` (Node ≥ 22); dřívější `node --test test/` na Windows testy nenašel.

Verze je v `package.json` a `src/version.js` (zobrazuje se v záhlaví); test hlídá, že se shodují.

## Přidání nové metody

1. Implementujte funkci v `src/stats/` jako čistou funkci nad poli čísel. Hodnoty `NaN` odstraňte pomocí `clean`.
2. Přidejte test s nezávislou referencí.
3. Přidejte ji do `METHODS` v `methods.js` (id, název, popis). Podle potřeby upravte `autoMethod` (kdy je doporučená) a `cautionFor` (kdy je „s výhradou“).
4. Zapojte ji do `analyze` ve `wizard.js` včetně krátkého odůvodnění (`recommendation.reason`) a případných upozornění.
5. Doplňte řádek do `INFO` v `overview.js` (velikost vzorku, požadavky, vlastnosti), jinak se v přehledu metod nezobrazí.
   Přidejte vzorový soubor do `examples/` a záznam do `EXAMPLES` v `examples.js` (soubor, obor, popis, nastavení, `design`, případně `manual: true`, pokud wizard doporučí jinou metodu). Test `examples.test.js` jinak selže.
6. Pokud je výsledek tabulkový, vraťte ho jako `report.postHoc`. Rozhraní ho vykreslí funkce `renderPostHoc`. Obecné tabulky patří do `report.tables`.
7. Přidejte nové soubory (včetně vzorového CSV) do seznamu `ASSETS` v `sw.js` a zvyšte číslo verze cache.

## Offline verze

`node tools/build-offline.mjs` (`npm run build:offline`) vytvoří `dist/RStatistika.html` a `dist/RStatistika-offline.zip`. Skript:

1. vloží CSS z `<link rel="stylesheet">` do `<style>`, ikonu jako data URI, odstraní manifest;
2. převede moduly od `src/app.js` a `src/overview.js` na funkce v jednom klasickém `<script>` (`import { a, b as c } from` → čtení z registru `__m`, `export` → návratová hodnota). Podporuje jen tvary `import { … } from '…'` a `export function/const/let/class`; jiný tvar skončí chybou;
3. vloží obsah vzorových souborů do `globalThis.RSTAT_EMBEDDED_EXAMPLES` (z `file://` nejde `fetch`) a nastaví `globalThis.RSTAT_OFFLINE = true` (skryje tlačítko stažení offline verze, service worker se registruje jen přes HTTP).

ZIP obsahuje složku `RStatistika/` s `RStatistika.html`, `CTIMNE.txt`, `LICENSE`, `PRIKLADY.txt` a `examples/`. Workflow `pages.yml` ho sestaví při každém nasazení, takže odpovídá aktuální verzi. Složka `dist/` není v gitu.

## Známé nedostatky

- `src/app.js`, `src/overview.js` a `index.html` nejsou pokryté automatickými testy a nebyly ručně ověřené na všech platformách.
- `npm test` je jediná kontrola v CI, chybí lint.
- Výpočet Tukeyho a Games-Howellova testu trvá u tří skupin řádově sekundu, protože integruje numericky.
