# Pokračování práce

Pracovní poznámky: poznatky o aplikaci, nalezené chyby, úkoly a postup jejich řešení. Nejnovější stav je nahoře v každé sekci.

## Požadavky

- Webová aplikace provozovatelná na Windows, Linuxu, macOS, Androidu i iOS.
- Po konverzi musí jít provozovat offline.

## Aktuální stav (2026-12-10, verze 1.6.2)

- **Online:** https://sova42.github.io/RStatistika/ (GitHub Pages, cache `sw.js` v24). Autor ověřil na Windows, macOS, Linuxu a Androidu.
- **Offline verze:** https://sova42.github.io/RStatistika/RStatistika-offline.zip, sestavuje se při každém nasazení (`tools/build-offline.mjs`).
- **Poslední funkční změna:** `f914229` na `main` (nové metody), CI (Ubuntu a Windows × Node 22, 24, 26) i nasazení úspěšné. Testy 157/157.

## Poznatky o aplikaci

- **Technologie:** PWA bez závislostí a bez sestavovacího kroku. Čisté ES moduly v `src/`, bez externích knihoven a CDN. Data se zpracovávají v prohlížeči, nic se neodesílá.
- **Instalovatelnost:** `manifest.webmanifest` (režim `standalone`), ikony PNG, SVG, maskable a `apple-touch-icon`.
- **Offline (PWA):** `sw.js` (nejdřív síť, při výpadku cache) předem ukládá `index.html`, manifest, ikony, všechny soubory ze `src/` a vzorové CSV. Test `examples.test.js` hlídá, že vzorové soubory a nové moduly jsou v `ASSETS`. Při změně souborů aplikace je nutné zvýšit verzi cache.
- **Offline verze (jeden HTML):** `tools/build-offline.mjs` převede moduly na funkce v jednom `<script>`, vloží CSS, ikonu a obsah vzorových souborů. Podporuje jen tvary `import { … } from '…'` a `export function/const/let/class`; jiný tvar v `src/` sestavení zastaví chybou. Funguje z `file://`.
- **Nasazení:** `.github/workflows/pages.yml` spustí testy, sestaví offline ZIP a nasadí `index.html`, manifest, `sw.js`, `LICENSE`, `icons/`, `src/`, `examples/` a `RStatistika-offline.zip`. `ci.yml` spouští `npm test` a sestavení offline verze na Ubuntu a Windows v Node 22, 24 a 26; nasazení běží v Node 24.
- **Postup v aplikaci:** načtení CSV (`csv.js`) → rozbor struktury souboru (`structure.js`: proveditelné cíle, předvýběr sloupců, nápověda k nevhodnému cíli) → wizard (`wizard.js`, `methods.js`) doporučí metodu, lze zvolit jinou → výsledek, grafy v SVG (`charts.js`) a protokol (`protocol.js`) jako HTML nebo PDF tiskem.
- **Přehled metod** (`overview.js`): tabulka 28 metod, název odkazuje na vzorový CSV (`examples.js`, 10 optometrie, 10 fotometrie), ZIP všech příkladů (`zip.js`), tlačítko „Stáhnout offline verzi“.
- **Cíle analýzy (8):** popis dat, jednovýběrový test, dvě nezávislé skupiny, párové srovnání, tři a více skupin, opakovaná měření, dvoufaktorová ANOVA, kategoriální data (kontingenční tabulka).
- **Statistické jádro:** `src/stats/`, 16 modulů bez DOM, testované proti SciPy, statsmodels a příkladům z podkladů MM_1.x. Testy v `test/` (16 souborů).
- **Záhlaví:** Balíček statistických metod pro vyhodnocení měření. Autor: Zdeněk Řehoř, Katedra optiky, PřF UP Olomouc. Určeno pro volné využití.
- **Prostředí na tomto počítači:** Node.js není nainstalovaný; pro testy se používá přenosný Node 22 v `e:\_Claude\.ClaudeStorage\RStatistika\node-v22.24.0-win-x64\node.exe` (`node.exe --test test/*.test.js`); opakovaně používané soubory patří do `.ClaudeStorage`, ne do temp. Bezpečnostní software blokuje `fetch` souborů `.zip` z lokálního serveru, proto se offline ZIP stahuje běžným odkazem.
- **Na iOS** může systém PWA cache vymazat (viz `PLAN.md`).

## Chyby a nesoulady

| # | Stav | Popis |
|---|---|---|
| 1 | vyřešeno | V repu byly `docs/METODY.md` a `docs/metody.md`, které na Windows a macOS kolidují. Sloučeny do `docs/metody.md` (zdroje pravidel, implementované metody, ověření, plánovaný rozsah). |
| 2 | vyřešeno | `PLAN.md` a `STRUKTURA.md` popisují neexistující architekturu (TypeScript, Vite, Web Worker, IndexedDB, složky `core/`, `methods/`, `public/`). Skutečná aplikace je plain JS bez sestavení. Oba soubory přepsány podle skutečného stavu, `PLAN.md` má u etap stav. |
| 3 | vyřešeno | `docs/vyvoj.md` je zastaralý: uvádí 4 cíle (`describe`, `two`, `paired`, `multi`) a 6 testovacích souborů. Ve skutečnosti je 7 cílů a 11 testovacích souborů. Doplněny cíle a položky `design`, `suggestMethods`, `methodChoice`, `tables`, všechny testovací soubory a kroky pro `methods.js` a `overview.js`. |
| 4 | vyřešeno | README v sekci Funkce uvádí „čtyři typy úloh“ a v sekci Omezení tvrdí, že chybí ANOVA s opakovaným měřením a Friedmanův test. Obojí je v `src/stats/models.js`. README opraveno: 7 cílů, všechny testy, tabulka wizardu pro všechny cíle, omezení (PDF jen tiskem, `file://`). |
| 5 | vyřešeno | `docs/metody.md` popisuje jen původní 4 cíle. Chybí jednovýběrové testy, opakovaná měření, dvoufaktorová ANOVA, Brown-Forsytheova ANOVA, Studentův t-test a Wilcoxonův test. Doplněno včetně post-hoc u opakovaných měření, velikostí efektu a referencí ověření. |
| 6 | vyřešeno | Čísla verzí: commit „Verze 0.3.0“ (2026-12-01), pak skok na 1.3.0 (2026-12-06, `package.json`), přitom README psalo „Vývojová verze (etapa 2)“ a `PLAN.md` plánuje release 1.0 až na konci. README teď uvádí 1.3.0 podle `package.json`. Autor rozhodl: verze 1.5.0 (`package.json`, `src/version.js`, zobrazuje se v záhlaví). |
| 7 | ověřit | Podklady se rozcházejí: katalog uvádí MM_1.6 a MM_1.7 „načteny jen částečně“, wizard uvádí MM_1.5 a 1.7 „nepodařilo načíst“. Podklady nejsou v repozitáři, bez nich nelze rozhodnout. |
| 8 | vyřešeno | Přehled metod (`overview.js`) u permutačního F-testu uváděl „post-hoc s Holmovou korekcí“, wizard ale po něm počítá Tukey HSD, při nevyvážených skupinách Games-Howell. Text opraven, cache v `sw.js` zvýšena na v17. |

## Úkoly

1. Ověřit offline i online verzi na iOS (Windows, macOS, Linux a Android ověřil autor 2026-12-09).
2. Ověřit podklady MM_1.5–1.7 (chyba 7).
3. Další metody z katalogu v `docs/metody.md`: BCa bootstrap, konjugované Bayesovské modely, McNemar, Fisher-Freeman-Halton, odhady z rozpětí, nejistoty měření (A/B, šíření).
4. Případně balení přes Capacitor (Android, iOS) nebo Tauri/Electron (desktop), pokud bude potřeba aplikace z obchodu nebo bez prohlížeče.

## Postup řešení (log)

- **2026-12-10:** Verze 1.6.2: μ0 u jednovýběrového testu: prázdné nebo rozepsané pole („-“, „0,“) ukáže neutrální výzvu místo červené chyby; neplatná hodnota červenou hlášku bez rady o sloupcích. Ověřeno v headless Edge (offline verze). `sw.js` v28.
- **2026-12-10:** Verze 1.6.1 (`package.json`, `src/version.js`, README). Pravidlo: při zavedení nové funkce se zvyšuje číslo verze. `sw.js` v27.
- **2026-12-10:** „Wilcoxonův znaménkový test“ přejmenován na „Wilcoxonův párový test znaménkových pořadí“: jde o signed-rank test, „znaménkový test“ je jiný test (sign test).
- **2026-12-10:** Revize výběru cílů a hlášek (všechny vzorové soubory × všechny cíle): číselný sloupec je značka skupiny jen tehdy, když se každá jeho hodnota opakuje (hodnocení 1–9 v širokém formátu už není „skupina“); párové a opakované měření nepočítá číselný faktor jako měření; u více skupin se navrhne faktor s nejméně úrovněmi (tonometr, ne pacient). Hlášky: odkaz na správný cíl (2 ↔ 3+ skupiny), „Není vybrán sloupec“ místo `Sloupec "undefined"`, kontingenční tabulka odmítne identifikátory a měřené hodnoty, upozornění na tytéž subjekty ve více skupinách, u dvoufaktorové ANOVA správný text při zamítnuté normalitě. V kroku 2 se u neproveditelného cíle ukáže důvod ze struktury souboru. `sw.js` v26, testy 164/164.
- **2026-12-10:** Srozumitelnější chyba u cílů „Dvě skupiny“ / „Tři a více skupin“, když zvolený sloupec skupin má každou hodnotu jen jednou (široký formát, např. `hodnoceni-osleni-svitidla.csv` se sloupcem `pozorovatel`): hláška vysvětlí, že nejde o značku skupiny, a odkáže na „Opakovaná měření“ / „Párové srovnání“. Jinak hláška vyjmenuje skupiny s jediným měřením. `sw.js` v25, testy 160/160.
- **2026-12-10:** Přepínač organizace dat: pořadí „Po řádcích“, „Ve sloupci“ (výchozí po řádcích). Při volbě „Ve sloupci“ přehled ukazuje jen řádek s počty, hlavičku a prvních 5 číselných sloupců, zbytek jen počtem. `sw.js` v24.

- **2026-12-10:** Pod přehledem načteného souboru přepínač „Organizace dat“ (Ve sloupci / Po řádcích, výchozí po řádcích). Volba „Ve sloupci“ převede data (`transposeRows` v `csv.js`: názvy sloupců se stanou značkou subjektu, textový první sloupec novou hlavičkou, jinak `mereni_1…`) a znovu sestaví přehled, cíle i krok 2; protokol uvádí převod u názvu souboru. Ověřeno v headless Edge. `sw.js` v23, testy 159/159.

- **2026-12-09:** Nové metody (úkol f): cíl „Souvislost dvou kategoriálních proměnných“ s Fisherovým exaktním testem 2 × 2 a χ² testem nezávislosti (`categorical.js`, ověřeno proti SciPy na 1e-10); bootstrap průměru, průměru rozdílů a rozdílu průměrů (`resampling.js`, shoda se `scipy.stats.bootstrap`); JZS Bayesův faktor pro jeden výběr, páry a dvě skupiny (`bayes.js`, shoda s R BayesFactor 17,25888 a SciPy quad). 8 nových metod v nabídce, přehledu i rozboru struktury souboru, 2 nové vzorové soubory (Fisher optometrie, χ² fotometrie), ostatní příklady sdílené. Opravena chyba grafů: osa y ukazovala místo nuly −5,55e-16. Ověřeno v Edge online i offline z `file://`. `sw.js` v22, testy 157/157.
- **2026-12-09:** Autor ověřil aplikaci na Windows, macOS, Androidu a Linuxu. Verze 1.5.0 (`src/version.js`, v záhlaví). GitHub Actions: `checkout@v7`, `setup-node@v7`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5` (běží na Node 24); CI matice Ubuntu + Windows × Node 22, 24, 26. `npm test` opraven na `node --test "test/*.test.js"` (na Windows dřív testy nenašel), `engines.node >= 22`. `sw.js` v21.
- **2026-12-09:** Uživatel ověřil nasazenou verzi: vše funguje, včetně tlačítka „Stáhnout offline verzi“. Aktualizován stav a seznam úkolů v tomto souboru.
- **2026-12-09:** Offline verze (úkol 1, varianta B): `tools/build-offline.mjs` sestaví jeden `RStatistika.html` (styly, 23 modulů, vzorové soubory uvnitř) a ZIP s návodem, licencí a příklady. Ověřeno v Edge z `file://`: načtení souboru, rozbor, ANOVA, post-hoc, grafy. Tlačítko „Stáhnout offline verzi“ vedle „Přehled metod“ (běžné stažení odkazem; `fetch` souboru .zip na tomto počítači blokuje bezpečnostní software, jiné typy souborů projdou). ZIP se sestavuje v `pages.yml`. V záhlaví informace o programu a autorovi. `sw.js` v20, testy 138/138.
- **2026-12-09:** Krok 1: pod přehledem souboru seznam proveditelných a neproveditelných cílů s konkrétními sloupci a důvody (`src/structure.js`). Krok 2: při nevhodném cíli žlutý rámeček s potřebnou strukturou, ukázkou hlavičky a vzorovým souborem; při vhodném cíli skrytý. Po volbě cíle se předvyberou vhodné sloupce (dřív zůstaly první sloupce a hned se ukázala chyba). Přehled v kroku 1 zarovnán do sloupců (dřív tabulátory, hlavička neseděla nad hodnotami). `sw.js` v19, testy 133/133, ověřeno snímky z Edge (headless).
- **2026-12-09:** Přehled metod: název každé z 20 metod odkazuje na vzorový CSV (10 optometrie, 10 fotometrie), pod názvem je popis a nastavení kroku 2. Tlačítko „Stáhnout všechny příklady (ZIP)“ (vlastní zápis ZIP v `src/zip.js`, funguje offline). 16 nových souborů vygenerováno skriptem (NumPy, SciPy) s kontrolou normality, shody rozptylů a Dean-Dixonova testu; 4 stávající příklady využity. U `wilcoxon1`, `student`, `wilcoxon` a `bfanova` wizard doporučí jinou metodu, popis to uvádí. Příklady jsou v cache `sw.js` (v18) a v nasazení (`pages.yml`). Testy 123/123 (lokálně přenosný Node 22).
- **2026-12-09:** Opraveny chyby 2–5 a 8: README, `docs/vyvoj.md`, `docs/PLAN.md`, `docs/STRUKTURA.md` a `docs/metody.md` odpovídají kódu, `docs/README.md` odkazuje na všechny dokumenty. Text v přehledu metod opraven, `sw.js` cache v17. Testy lokálně nespuštěny (chybí Node.js), změna v kódu je jen v textovém řetězci, který žádný test nekontroluje.
- **2026-12-09:** Repo naklonováno. Kolize `METODY.md` a `metody.md` vyřešena sloučením (chyba 1), odkazy upraveny v `docs/STRUKTURA.md` a `docs/README.md`. Prošel jsem obsah repozitáře a sepsal poznatky, chyby a úkoly do tohoto souboru.
