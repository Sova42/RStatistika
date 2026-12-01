# RStatistika

Cross-platform (PWA) aplikace pro statistické zpracování CSV dat. Průvodce (wizard) podle typu úlohy a velikosti vzorku vybere vhodný test, ověří jeho předpoklady a vytvoří protokol. Běží v prohlížeči na Windows, Linux, macOS, Android i iOS. Data se zpracovávají lokálně a aplikace nenačítá žádné externí knihovny.

**Živá verze:** https://sova42.github.io/RStatistika/

Cíl projektu: vývoj aplikace pro statistické zpracování dat pro různé operační systémy. Metodika vychází z výukových materiálů MM_1.x (předmět Metody měření, UP Olomouc), zejména z částí o malých vzorcích (n < 10) a o ANOVA a jejích limitech.

## Stav

Vývojová verze (etapa 2). Statistické jádro je pokryté automatickými testy, které porovnávají výsledky se SciPy a statsmodels a s příklady z podkladů. Uživatelské rozhraní zatím neprošlo systémovým ručním testováním v prohlížečích na všech platformách. PWA má ikony (PNG a SVG) a je nasazená na GitHub Pages.

## Funkce

- Import CSV: automatická detekce oddělovače (`;`, tabulátor, `,`, `|`), desetinné čárky nebo tečky, uvozovek a BOM. Chybějící hodnoty (`NA`, `NaN`, prázdné pole) se počítají zvlášť.
- Popisná statistika: n, průměr, SD, minimum, kvartily, medián, maximum.
- Čtyři typy úloh: popis dat, dvě nezávislé skupiny, párové srovnání, tři a více skupin.
- Kontrola předpokladů: Shapiro-Wilk, Levene, Dean-Dixonův Q-test na odlehlé hodnoty (n = 4–9).
- Testy: Welchův a párový t-test, Mann-Whitney, jednofaktorová a Welchova ANOVA, Kruskal-Wallis, exaktní permutační testy pro malé vzorky.
- Post-hoc srovnání: Tukey HSD, Games-Howell, Dunnův test s Holmovou korekcí.
- Grafy (SVG, bez knihoven): bodový graf všech měření, boxplot, histogram s křivkou normálního rozdělení, Q-Q graf.
- Protokol: export výsledků včetně grafů do samostatného HTML souboru.
- Offline provoz přes service worker.

## Rychlý start

Aplikace je statická, stačí ji servírovat přes HTTP (service worker a ES moduly nefungují z `file://`):

```
python -m http.server 8000
```

Poté otevřete `http://localhost:8000`, nahrajte CSV, zvolte cíl analýzy a sloupce a klikněte na „Vyhodnotit“.

Testy (Node.js 20 nebo novější, bez závislostí):

```
npm test
```

## Formát vstupu

První řádek je záhlaví. Sloupec je číselný, pokud jsou všechny jeho neprázdné hodnoty čísla. Ostatní sloupce se berou jako kategoriální a hodí se jako sloupec se skupinami.

```
skupina;hodnota
A;7,1
A;9,8
B;9,2
B;11,6
```

Pro párové srovnání jsou potřeba dva číselné sloupce (např. `vsede;vleze`). Řádek s chybějící hodnotou v jednom z nich se vynechá.

## Jak wizard volí metodu

Malý vzorek znamená, že alespoň jedna skupina (u párů počet párů) má méně než 10 měření.

| Úloha | Malý vzorek (n < 10) | n ≥ 10, normalita nezamítnuta | n ≥ 10, normalita zamítnuta |
|---|---|---|---|
| Dvě nezávislé skupiny | exaktní permutační test | Welchův t-test | Mann-Whitney |
| Párové srovnání | permutační test se změnou znamének | párový t-test | permutační test se změnou znamének |
| Tři a více skupin | permutační F-test | ANOVA, při nestejných rozptylech Welchova ANOVA | Kruskal-Wallis |

Po významném výsledku u tří a více skupin se automaticky zobrazí post-hoc srovnání: Tukey HSD (vyvážené skupiny, shodné rozptyly), Games-Howell (nestejná n nebo rozptyly) nebo Dunnův test (po Kruskal-Wallisově testu). Při n < 10 wizard test normality záměrně vynechá, protože má velmi nízkou sílu (MM_1.9). Podrobnosti jsou v [docs/metody.md](docs/metody.md).

## Struktura repozitáře

```
index.html            vstupní stránka
manifest.webmanifest  PWA manifest
sw.js                 service worker (offline cache)
icons/                ikony PWA (PNG a SVG)
package.json          skript npm test
src/app.js            propojení rozhraní (načtení CSV, wizard, export)
src/csv.js            parser CSV a detekce typů sloupců
src/wizard.js         výběr metody a sestavení výsledku (analyze)
src/protocol.js       HTML tělo výsledku a protokol
src/charts.js         grafy v SVG
src/samples.js        výběr dat pro grafy podle cíle analýzy
src/stats/            statistické metody (bez závislosti na DOM)
test/                 automatické testy (node:test)
docs/                 dokumentace
.github/workflows/    ci.yml (testy) a pages.yml (nasazení)
LICENSE               GNU GPL v3
```

## Nasazení

Aplikaci na GitHub Pages nasazuje workflow `.github/workflows/pages.yml`. Při každém pushi do `main` spustí testy a pokud projdou, zkopíruje do `_site` jen `index.html`, `manifest.webmanifest`, `sw.js`, `LICENSE` a složky `icons` a `src`. V nastavení repozitáře musí být u Pages zvolený zdroj „GitHub Actions“. Při změně souborů aplikace je potřeba zvýšit číslo verze cache v `sw.js`, jinak prohlížeč může další dobu používat staré soubory.

## Omezení

- Mann-Whitney používá normální aproximaci s opravou na shody, Kruskal-Wallis χ² aproximaci. U velmi malých vzorků je nahrazuje permutační test.
- Rozdělení studentizovaného rozpětí (Tukey, Games-Howell) se počítá numerickou integrací. Odchylka od SciPy je u p-hodnot pod 2·10⁻⁵.
- Dean-Dixonův test má kritické hodnoty jen pro n = 4–9 a α = 0,05.
- Tukey a Games-Howell předpokládají přibližnou normalitu, kterou lze při n < 10 těžko ověřit.
- Nezávislost měření (např. obě oči jednoho pacienta) aplikace nemůže zkontrolovat, plyne z designu studie.
- Chybí: PDF export, ANOVA s opakovaným měřením a Friedmanův test, bootstrap, Bayesovské metody a Fisherův exaktní test (zmiňované v podkladech MM_1.8 a MM_1.9).

## Licence

Copyright (C) 2026 Sova42 (Owl42)

Tento program je svobodný software: můžete ho šířit a upravovat podle podmínek GNU General Public License ve verzi 3, vydávané Free Software Foundation. Pozdější verze licence se neuplatňují (SPDX: `GPL-3.0-only`). Program je šířen v naději, že bude užitečný, ale bez jakékoli záruky. Úplné znění je v souboru [LICENSE](LICENSE) (originál v angličtině).
