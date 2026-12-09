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
| 2 | otevřeno | `PLAN.md` a `STRUKTURA.md` popisují neexistující architekturu (TypeScript, Vite, Web Worker, IndexedDB, složky `core/`, `methods/`, `public/`). Skutečná aplikace je plain JS bez sestavení. |
| 3 | otevřeno | `docs/vyvoj.md` je zastaralý: uvádí 4 cíle (`describe`, `two`, `paired`, `multi`) a 6 testovacích souborů. Ve skutečnosti je 7 cílů a 11 testovacích souborů. |
| 4 | otevřeno | README v sekci Funkce uvádí „čtyři typy úloh“ a v sekci Omezení tvrdí, že chybí ANOVA s opakovaným měřením a Friedmanův test. Obojí je v `src/stats/models.js`. |
| 5 | otevřeno | `docs/metody.md` popisuje jen původní 4 cíle. Chybí jednovýběrové testy, opakovaná měření, dvoufaktorová ANOVA, Brown-Forsytheova ANOVA, Studentův t-test a Wilcoxonův test. |
| 6 | otevřeno | Čísla verzí nesedí: commit „Verze 0.3.0“ a `package.json` 1.3.0. |
| 7 | ověřit | Podklady se rozcházejí: katalog uvádí MM_1.6 a MM_1.7 „načteny jen částečně“, wizard uvádí MM_1.5 a 1.7 „nepodařilo načíst“. |

## Úkoly

1. **Offline konverze:** zvolit způsob a připravit sestavení.
   - Varianta A: obal (Capacitor pro Android a iOS, Tauri nebo Electron pro desktop), který servíruje soubory přes vlastní protokol.
   - Varianta B: skript, který sloučí aplikaci do jednoho HTML souboru s vloženými skripty a CSS. Pak funguje i otevření z disku (`file://`) bez serveru.
2. Sjednotit dokumentaci se skutečným stavem (chyby 2–6).
3. Ručně otestovat rozhraní v prohlížečích na všech platformách (podle README zatím neproběhlo).
4. Doplnit chybějící metody podle katalogu v `docs/metody.md` (bootstrap, Bayes, Fisherův exaktní test aj.).

## Postup řešení (log)

- **2026-12-09:** Repo naklonováno. Kolize `METODY.md` a `metody.md` vyřešena sloučením (chyba 1), odkazy upraveny v `docs/STRUKTURA.md` a `docs/README.md`. Prošel jsem obsah repozitáře a sepsal poznatky, chyby a úkoly do tohoto souboru.
