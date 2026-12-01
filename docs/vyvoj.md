# Vývojová dokumentace

## Architektura

Aplikace je statická, bez sestavovacího kroku a bez závislostí. Kód jsou ES moduly. Statistická vrstva (`src/stats/`, `src/wizard.js`, `src/protocol.js`, `src/charts.js`, `src/samples.js`, `src/csv.js`) nepoužívá DOM, a proto ji lze testovat v Node.js. S DOM pracuje jen `src/app.js`.

## Tok dat

1. `app.js` načte soubor a zavolá `parseCSV` a `toDataset` (`csv.js`). Výsledkem je `{ decimal, nRows, columns: [{ name, type, values, missing }] }`.
2. Uživatel vybere cíl (`goal`: `describe`, `two`, `paired`, `multi`), sloupce a hladinu α. Dohromady tvoří objekt `design`.
3. `analyze(ds, design)` (`wizard.js`) vrátí objekt `report` se skupinami, kontrolami předpokladů, upozorněními, doporučenou metodou, výsledkem a případně položkou `postHoc`.
4. `renderReportBody(report)` (`protocol.js`) vytvoří HTML výsledku. K němu `app.js` přidá `renderPostHoc(report)` a `renderCharts(extractSamples(ds, design))`.
5. Tlačítko pro stažení zavolá `renderProtocol` a vloží tabulku post-hoc a grafy před první `<hr>`. Texty z dat jsou vždy escapované, takže se `<hr>` v dokumentu nemůže objevit dřív.

## Struktura objektu report

```
{ goal, goalLabel, alpha,
  groups: [{ name, n, missing, mean, sd, min, q1, median, q3, max }],
  checks: [{ name, status: 'pass'|'fail'|'skipped'|'info', text, rows? }],
  warnings: [string], notes: [string],
  recommendation: { method, reason },
  result: { method, p, statistic?, pOneSided?, exact?, permutations?, effect?, reference? },
  postHoc?: { method, rows: [{ a, b, diff, p, lo?, hi? }], alpha, reason, diffLabel?, pLabel? },
  significant }
```

## Testy

`npm test` spustí `node --test test/`. Soubory jsou rozdělené podle témat:

| Soubor | Obsah |
|---|---|
| `stats.test.js` | CSV, popisná statistika, t-testy, Mann-Whitney, ANOVA |
| `assumptions.test.js` | Shapiro-Wilk, Levene, Kruskal-Wallis, permutační test |
| `wizard.test.js` | Q-test, exaktní testy, wizard a protokol |
| `charts.test.js` | SVG grafy a výběr dat pro grafy |
| `posthoc.test.js` | Tukey, Games-Howell, Welchova ANOVA a napojení na wizard |
| `dunn.test.js` | Dunnův test, Holmova korekce a větev Kruskal-Wallis |

Referenční hodnoty jsou v testech zapsané jako čísla s komentářem, ze kterého nástroje pocházejí. Při přidání metody je dobré spočítat referenci nezávisle (SciPy, statsmodels, R) a přidat i příklad z podkladů, pokud existuje.

CI (`.github/workflows/ci.yml`) spouští `npm test` v Node.js 20 při každém pushi a pull requestu.

## Přidání nové metody

1. Implementujte funkci v `src/stats/` jako čistou funkci nad poli čísel. Hodnoty `NaN` odstraňte pomocí `clean`.
2. Přidejte test s nezávislou referencí.
3. Zapojte ji do `analyze` ve `wizard.js` včetně krátkého odůvodnění (`recommendation.reason`) a případných upozornění.
4. Pokud je výsledek tabulkový, vraťte ho jako `report.postHoc`. Rozhraní ho vykreslí funkce `renderPostHoc`.
5. Přidejte nový soubor do seznamu `ASSETS` v `sw.js` a zvyšte číslo verze cache.

## Známé nedostatky

- `src/app.js` a `index.html` nejsou pokryté automatickými testy a nebyly ručně ověřené na všech platformách.
- `npm test` je jediná kontrola v CI, chybí lint.
- Výpočet Tukeyho a Games-Howellova testu trvá u tří skupin řádově sekundu, protože integruje numericky.
