# Pokračování práce

Pracovní poznámky: poznatky o aplikaci, nalezené chyby, úkoly a postup jejich řešení. Nejnovější stav je nahoře v každé sekci.

## Požadavky

- Webová aplikace provozovatelná na Windows, Linuxu, macOS, Androidu i iOS.
- Po konverzi musí jít provozovat offline.

## Poznatky o aplikaci (stav k 2026-12-09, verze 1.3.0)

- **Technologie:** PWA bez závislostí a bez sestavovacího kroku. Čisté ES moduly v `src/`, bez externích knihoven a CDN. Data se zpracovávají v prohlížeči, nic se neodesílá.
- **Instalovatelnost:** `manifest.webmanifest` (režim `standalone`), ikony PNG, SVG, maskable a `apple-touch-icon`.
- **Offline:** `sw.js` (cache `rstatistika-v16`, nejdřív síť, při výpadku cache) předem ukládá `index.html`, manifest, ikony a všech 22 souborů ze `src/`. Seznam `ASSETS` odpovídá skutečným souborům. Při změně souborů je nutné zvýšit verzi cache.
- **Nasazení:** `.github/workflows/pages.yml` spustí testy a nasadí na https://sova42.github.io/RStatistika/. `ci.yml` spouští `npm test` (`node --test test/`, Node 20).
- **Postup v aplikaci:** načtení CSV (`csv.js`) → výběr cíle → wizard (`wizard.js`, `methods.js`) doporučí metodu, lze zvolit i jinou → výsledek, grafy v SVG (`charts.js`) a protokol (`protocol.js`) ke stažení jako HTML nebo k tisku do PDF. `overview.js` zobrazuje přehled metod.
- **Cíle analýzy (7):** popis dat, jednovýběrový test, dvě nezávislé skupiny, párové srovnání, tři a více skupin, opakovaná měření (RM-ANOVA, Friedman, permutační RM), dvoufaktorová ANOVA.
- **Statistické jádro:** `src/stats/`, 13 modulů bez DOM, testované proti SciPy, statsmodels a příkladům z podkladů MM_1.x. Testy jsou v `test/` (11 souborů).
- **Pro offline konverzi je důležité:**
  - Aplikace nepoběží z `file://`, protože ES moduly i service worker vyžadují HTTP.
  - Nepoužívá `fetch`, `localStorage`, IndexedDB ani Web Workery. Export protokolu jde přes `Blob`, tisk do PDF přes `iframe`, obojí funguje i offline.
  - Na iOS může systém PWA cache vymazat (viz `PLAN.md`).
- **Prostředí na tomto počítači:** není nainstalovaný Node.js, testy proto nelze spustit lokálně (běží v CI).

## Chyby a nesoulady

| # | Stav | Popis |
|---|---|---|
| 1 | vyřešeno | V repu byly `docs/METODY.md` a `docs/metody.md`, které na Windows a macOS kolidují. Sloučeny do `docs/metody.md` (zdroje pravidel, implementované metody, ověření, plánovaný rozsah). |
| 2 | vyřešeno | `PLAN.md` a `STRUKTURA.md` popisují neexistující architekturu (TypeScript, Vite, Web Worker, IndexedDB, složky `core/`, `methods/`, `public/`). Skutečná aplikace je plain JS bez sestavení. Oba soubory přepsány podle skutečného stavu, `PLAN.md` má u etap stav. |
| 3 | vyřešeno | `docs/vyvoj.md` je zastaralý: uvádí 4 cíle (`describe`, `two`, `paired`, `multi`) a 6 testovacích souborů. Ve skutečnosti je 7 cílů a 11 testovacích souborů. Doplněny cíle a položky `design`, `suggestMethods`, `methodChoice`, `tables`, všechny testovací soubory a kroky pro `methods.js` a `overview.js`. |
| 4 | vyřešeno | README v sekci Funkce uvádí „čtyři typy úloh“ a v sekci Omezení tvrdí, že chybí ANOVA s opakovaným měřením a Friedmanův test. Obojí je v `src/stats/models.js`. README opraveno: 7 cílů, všechny testy, tabulka wizardu pro všechny cíle, omezení (PDF jen tiskem, `file://`). |
| 5 | vyřešeno | `docs/metody.md` popisuje jen původní 4 cíle. Chybí jednovýběrové testy, opakovaná měření, dvoufaktorová ANOVA, Brown-Forsytheova ANOVA, Studentův t-test a Wilcoxonův test. Doplněno včetně post-hoc u opakovaných měření, velikostí efektu a referencí ověření. |
| 6 | ověřit | Čísla verzí: commit „Verze 0.3.0“ (2026-12-01), pak skok na 1.3.0 (2026-12-06, `package.json`), přitom README psalo „Vývojová verze (etapa 2)“ a `PLAN.md` plánuje release 1.0 až na konci. README teď uvádí 1.3.0 podle `package.json`. Zda měla být verze 0.4.0, musí rozhodnout autor. |
| 7 | ověřit | Podklady se rozcházejí: katalog uvádí MM_1.6 a MM_1.7 „načteny jen částečně“, wizard uvádí MM_1.5 a 1.7 „nepodařilo načíst“. Podklady nejsou v repozitáři, bez nich nelze rozhodnout. |
| 8 | vyřešeno | Přehled metod (`overview.js`) u permutačního F-testu uváděl „post-hoc s Holmovou korekcí“, wizard ale po něm počítá Tukey HSD, při nevyvážených skupinách Games-Howell. Text opraven, cache v `sw.js` zvýšena na v17. |

## Úkoly

- GitHub Actions hlásí zastaralé akce pro Node.js 20 (`actions/checkout@v4`, `setup-node@v4` aj.): aktualizovat akce a CI na novější Node.
- `npm test` (`node --test test/`) na Windows s Node 22 nenajde testy, funguje `node --test test/*.test.js`. V CI (Linux, Node 20) projde.
1. **Offline konverze:** varianta B hotová (offline verze v jednom HTML). Varianta A (Capacitor, Tauri) zatím ne; ověřit otevření `RStatistika.html` z disku na Androidu a iOS (mobilní prohlížeče místní soubory často neotevírají).
   - Varianta A: obal (Capacitor pro Android a iOS, Tauri nebo Electron pro desktop), který servíruje soubory přes vlastní protokol.
   - Varianta B: skript, který sloučí aplikaci do jednoho HTML souboru s vloženými skripty a CSS. Pak funguje i otevření z disku (`file://`) bez serveru.
2. Rozhodnout s autorem verzi (chyba 6) a ověřit podklady MM_1.5–1.7 (chyba 7).
3. Ručně otestovat rozhraní v prohlížečích na všech platformách (podle README zatím neproběhlo).
4. Doplnit chybějící metody podle katalogu v `docs/metody.md` (bootstrap, Bayes, Fisherův exaktní test aj.).

## Postup řešení (log)

- **2026-12-09:** Offline verze (úkol 1, varianta B): `tools/build-offline.mjs` sestaví jeden `RStatistika.html` (styly, 23 modulů, vzorové soubory uvnitř) a ZIP s návodem, licencí a příklady. Ověřeno v Edge z `file://`: načtení souboru, rozbor, ANOVA, post-hoc, grafy. Tlačítko „Stáhnout offline verzi“ vedle „Přehled metod“ (běžné stažení odkazem; `fetch` souboru .zip na tomto počítači blokuje bezpečnostní software, jiné typy souborů projdou). ZIP se sestavuje v `pages.yml`. V záhlaví informace o programu a autorovi. `sw.js` v20, testy 138/138.
- **2026-12-09:** Krok 1: pod přehledem souboru seznam proveditelných a neproveditelných cílů s konkrétními sloupci a důvody (`src/structure.js`). Krok 2: při nevhodném cíli žlutý rámeček s potřebnou strukturou, ukázkou hlavičky a vzorovým souborem; při vhodném cíli skrytý. Po volbě cíle se předvyberou vhodné sloupce (dřív zůstaly první sloupce a hned se ukázala chyba). Přehled v kroku 1 zarovnán do sloupců (dřív tabulátory, hlavička neseděla nad hodnotami). `sw.js` v19, testy 133/133, ověřeno snímky z Edge (headless).
- **2026-12-09:** Přehled metod: název každé z 20 metod odkazuje na vzorový CSV (10 optometrie, 10 fotometrie), pod názvem je popis a nastavení kroku 2. Tlačítko „Stáhnout všechny příklady (ZIP)“ (vlastní zápis ZIP v `src/zip.js`, funguje offline). 16 nových souborů vygenerováno skriptem (NumPy, SciPy) s kontrolou normality, shody rozptylů a Dean-Dixonova testu; 4 stávající příklady využity. U `wilcoxon1`, `student`, `wilcoxon` a `bfanova` wizard doporučí jinou metodu, popis to uvádí. Příklady jsou v cache `sw.js` (v18) a v nasazení (`pages.yml`). Testy 123/123 (lokálně přenosný Node 22).
- **2026-12-09:** Opraveny chyby 2–5 a 8: README, `docs/vyvoj.md`, `docs/PLAN.md`, `docs/STRUKTURA.md` a `docs/metody.md` odpovídají kódu, `docs/README.md` odkazuje na všechny dokumenty. Text v přehledu metod opraven, `sw.js` cache v17. Testy lokálně nespuštěny (chybí Node.js), změna v kódu je jen v textovém řetězci, který žádný test nekontroluje.
- **2026-12-09:** Repo naklonováno. Kolize `METODY.md` a `metody.md` vyřešena sloučením (chyba 1), odkazy upraveny v `docs/STRUKTURA.md` a `docs/README.md`. Prošel jsem obsah repozitáře a sepsal poznatky, chyby a úkoly do tohoto souboru.
