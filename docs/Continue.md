# Pokračování práce

Pracovní poznámky: poznatky o aplikaci, otevřené problémy, úkoly a stručný log. Nejnovější stav je nahoře v každé sekci. Podrobnosti starších změn jsou v historii gitu.

## Požadavky

- Webová aplikace provozovatelná na Windows, Linuxu, macOS, Androidu i iOS.
- Po konverzi musí jít provozovat offline.

## Aktuální stav (2026-12-14, verze 1.7.0)

- **Online:** https://sova42.github.io/RStatistika/ (GitHub Pages, cache `sw.js` v30). Autor ověřil na Windows, macOS, Linuxu a Androidu.
- **Offline verze:** https://sova42.github.io/RStatistika/RStatistika-offline.zip, sestavuje se při každém nasazení (`tools/build-offline.mjs`).
- **CI:** `ci.yml` (Ubuntu a Windows × Node 22, 24, 26) a `pages.yml` (testy, sestavení offline ZIP, nasazení v Node 24). Testy 176/176.

## Poznatky o aplikaci

- **Technologie:** PWA bez závislostí a bez sestavovacího kroku. Čisté ES moduly v `src/`, bez externích knihoven a CDN. Data se zpracovávají v prohlížeči, nic se neodesílá.
- **Instalovatelnost:** `manifest.webmanifest` (režim `standalone`), ikony PNG, SVG, maskable a `apple-touch-icon`.
- **Offline (PWA):** `sw.js` (nejdřív síť, při výpadku cache) předem ukládá `index.html`, manifest, ikony, všechny soubory ze `src/` a vzorové CSV. Test `examples.test.js` hlídá, že vzorové soubory a nové moduly jsou v `ASSETS`. Při změně souborů aplikace je nutné zvýšit verzi cache.
- **Offline verze (jeden HTML):** `tools/build-offline.mjs` převede moduly na funkce v jednom `<script>`, vloží CSS, ikonu a obsah vzorových souborů. Podporuje jen tvary `import { … } from '…'` a `export function/const/let/class`; jiný tvar v `src/` sestavení zastaví chybou. Funguje z `file://`. Odkaz „Stáhnout offline verzi“ stahuje běžně (ne `fetch`), protože bezpečnostní software na autorově počítači blokuje `fetch` souborů `.zip`.
- **Postup v aplikaci:** načtení CSV (`csv.js`) s přepínačem „Organizace dat“ (po řádcích = řádek je subjekt; ve sloupci = převod `transposeRows`) → rozbor struktury souboru (`structure.js`: proveditelné cíle, předvýběr sloupců, nápověda k nevhodnému cíli) → wizard (`wizard.js`, `methods.js`) doporučí metodu, lze zvolit jinou → výsledek, grafy v SVG (`charts.js`) a protokol (`protocol.js`) jako HTML nebo PDF tiskem.
- **Cíle analýzy (8):** popis dat, jednovýběrový test, dvě nezávislé skupiny, párové srovnání, tři a více skupin, opakovaná měření, dvoufaktorová ANOVA, kategoriální data (kontingenční tabulka). Metody: 26 v `methods.js`; přehled metod (`overview.js`) odkazuje na vzorové CSV v `examples/` (`examples.js`), ZIP všech příkladů (`zip.js`).
- **Rozpoznání struktury (`structure.js`):**
  - Značka skupiny: 2–20 úrovní, alespoň jedna se opakuje. Číselný sloupec jen při nejvýš n/2 úrovních, z nichž se každá opakuje; nemá-li soubor jiný číselný sloupec s měřeními (široký formát), navíc jen při vyvážených úrovních. Hodnocení na stupnici v širokém formátu tak není „skupina“.
  - Párové a opakované měření nepočítá číselný faktor jako měření. U více skupin se navrhne faktor s nejméně úrovněmi.
  - Kontingenční tabulka: odmítne identifikátory (každá hodnota jednou), měřené hodnoty a plán pokusu (každá kombinace dvou sloupců stejně často, `balancedCrossed`).
  - Wizard upozorní, když tíž subjekti jsou ve více skupinách (skupiny nejsou nezávislé), a u chyb odkáže na správný cíl. U neproveditelného cíle ukáže krok 2 důvod ze struktury souboru.
- **Statistické jádro:** `src/stats/`, 15 modulů bez DOM, testované proti SciPy, statsmodels, R a příkladům z podkladů MM_1.x. Testy v `test/` (16 souborů).
- **Číslo verze:** při každé nové funkci se zvyšuje (nová funkce → 1.x.0, oprava → 1.x.y) ve stejném commitu: `package.json` a `src/version.js` (shodu hlídá `test/offline.test.js`), README a nadpis „Aktuální stav“ v tomto souboru. Zároveň se zvyšuje cache v `sw.js`.
- **Záhlaví:** Balíček statistických metod pro vyhodnocení měření. Autor: Zdeněk Řehoř, Katedra optiky, PřF UP Olomouc. Určeno pro volné využití.
- **Prostředí na tomto počítači:** Node.js není nainstalovaný. Opakovaně používané soubory patří do `e:\_Claude\.ClaudeStorage\RStatistika\`, ne do temp:
  - přenosný Node 22: `node-v22.24.0-win-x64\node.exe` (`node.exe --test test/*.test.js`, `node.exe tools/build-offline.mjs`),
  - `tools\goals-matrix.mjs`: všechny vzorové soubory × všechny cíle s předvyplněnými sloupci, vypíše doporučenou metodu nebo hlášku,
  - `tools\edge-check-mu0.mjs`: headless Edge přes DevTools protokol (načte CSV do `dist/RStatistika.html`, přepíná cíl a μ0, vypíše hlášku); vzor pro další kontroly UI.
- **Na iOS** může systém PWA cache vymazat (viz `PLAN.md`).

## Otevřené problémy

| # | Stav | Popis |
|---|---|---|
| 7 | ověřit | Podklady se rozcházejí: katalog uvádí MM_1.6 a MM_1.7 „načteny jen částečně“, wizard uvádí MM_1.5 a 1.7 „nepodařilo načíst“. Podklady nejsou v repozitáři, bez nich nelze rozhodnout. |

Vyřešené problémy 1–6 a 8–10 viz log a historie gitu.

## Úkoly

1. Ověřit offline i online verzi na iOS.
2. Ověřit podklady MM_1.5–1.7 (problém 7).
3. Další metody z katalogu v `docs/metody.md`: BCa bootstrap, konjugované Bayesovské modely, McNemar, Fisher-Freeman-Halton, odhady z rozpětí, nejistoty měření (A/B, šíření).
4. Případně balení přes Capacitor (Android, iOS) nebo Tauri/Electron (desktop), pokud bude potřeba aplikace z obchodu nebo bez prohlížeče.

## Log

- **2026-12-14, 1.7.0:** Post-hoc metody doplněny všude, kde po významném celkovém testu chyběly nebo neodpovídaly jeho předpokladům. Po permutačním F-testu párové permutační testy s Holmovou korekcí (dřív Tukey/Games-Howell, které předpokládají normalitu). Dvoufaktorová ANOVA: Tukey HSD na odhadnutých marginálních průměrech pro významný faktor s alespoň 3 úrovněmi, při významné interakci jednoduché efekty (úrovně faktoru s více úrovněmi v každé úrovni druhého, shodně s emmeans); v blokovém návrhu bez opakování se blok (faktor s více úrovněmi) neporovnává. Kontingenční tabulka větší než 2 × 2: upravená standardizovaná rezidua s Bonferroniho korekcí. Ověřeno proti NumPy/SciPy (i nevyvážený návrh) a v headless Edge. `sw.js` v30, testy 176/176.
- **2026-12-10, 1.6.3:** Vyřešeny problémy 9 a 10. (9) Hodnocení na stupnici od mnoha pozorovatelů v širokém formátu se už nepovažuje za značku skupiny (číselný faktor bez jiného měřeného sloupce musí mít vyvážené úrovně). (10) Kontingenční tabulka odmítne plán pokusu (pacient × tonometr, osvětlenost × věková skupina) a odkáže na dvoufaktorové srovnání; v přehledu cílů se nenabídne. `Continue.md` vyčištěn od zastaralých informací. `sw.js` v29, testy 167/167.
- **2026-12-10, 1.6.2:** μ0 u jednovýběrového testu: prázdné nebo rozepsané pole ukáže neutrální výzvu místo červené chyby, neplatná hodnota červenou hlášku. Ověřeno v headless Edge.
- **2026-12-10, 1.6.1:** Revize výběru cílů a chybových hlášek (všechny vzorové soubory × všechny cíle, viz „Rozpoznání struktury“). „Wilcoxonův znaménkový test“ přejmenován na „Wilcoxonův párový test znaménkových pořadí“ (signed-rank; „znaménkový test“ je jiný test). Zavedeno pravidlo o číslech verzí.
- **2026-12-10:** Přepínač „Organizace dat“ (Po řádcích / Ve sloupci, výchozí po řádcích); při převodu ze sloupců přehled ukazuje jen prvních 5 číselných sloupců. Ověřeno v headless Edge.
- **2026-12-09:** Nové metody: Fisherův exaktní test 2 × 2, χ² test nezávislosti, bootstrap (průměr, páry, rozdíl průměrů), JZS Bayesův faktor (jeden výběr, páry, dvě skupiny), ověřeno proti SciPy a R BayesFactor. Oprava osy y grafů (−5,55e-16 místo nuly).
- **2026-12-09, 1.5.0:** Autor ověřil aplikaci na Windows, macOS, Androidu a Linuxu. Aktualizované GitHub Actions, CI matice Ubuntu + Windows × Node 22, 24, 26, `npm test` funguje i na Windows.
- **2026-12-09:** Offline verze (jeden HTML + ZIP, tlačítko „Stáhnout offline verzi“). Rozbor struktury souboru v kroku 1 a nápověda k nevhodnému cíli v kroku 2. Vzorové soubory pro každou metodu a ZIP všech příkladů.
- **2026-12-09:** Dokumentace (README, `docs/`) uvedena do souladu s kódem, sloučeny `METODY.md` a `metody.md` (problémy 1–6, 8).
