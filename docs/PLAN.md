# RStatistika – plán práce

## Technologie

- **Zvoleno:** statická webová aplikace (PWA) v čistém JavaScriptu (ES moduly), bez sestavovacího kroku a bez závislostí. Offline provoz přes service worker (`sw.js`). Statistické jádro je vlastní (`src/stats/`) a běží v hlavním vlákně prohlížeče. Testy běží v Node.js (`node:test`).
- **Původní návrh (nerealizováno):** TypeScript, Vite, Vitest, výpočty ve Web Workeru, IndexedDB, Pyodide jako referenční kontrola. Od něj se upustilo ve prospěch řešení bez sestavení.
- **Balení pro offline provoz mimo prohlížeč (zatím nerealizováno):** Capacitor (Android, iOS), Tauri nebo Electron (desktop), případně sloučení do jednoho HTML souboru (viz [Continue.md](Continue.md)).
- Validace proti R, SciPy, statsmodels a příkladům z přednášek MM_1.4–MM_1.10.

## Etapy

| # | Etapa | Stav |
|---|---|---|
| 0 | Kostra projektu, testy, CI | hotovo (bez sestavení, `node:test`, GitHub Actions) |
| 1 | Datová vrstva: CSV import, typy sloupců | hotovo; ukládání dat (IndexedDB) se nedělá |
| 2 | Jádro I: rozdělení, popisná statistika | hotovo; nejistoty měření chybí |
| 3 | Předpoklady: Shapiro-Wilk, Levene, Q-test, grafy | hotovo; Anderson-Darling a Kolmogorov-Smirnov chybí |
| 4 | Parametrické testy a ANOVA | hotovo (t-testy, ANOVA Fisher, Welch, Brown-Forsythe, RM-ANOVA, dvoufaktorová) |
| 5 | Neparametrické a exaktní/permutační testy | hotovo (Mann-Whitney, Wilcoxon, Kruskal-Wallis, Friedman, permutační testy) |
| 6 | Bootstrap, Bayes, odhady z rozpětí | nezačato |
| 7 | Wizard (n, normalita, odlehlé hodnoty, párovost, počet skupin) | hotovo pro 7 cílů analýzy |
| 8 | UI (doporučená metoda, ruční volba, grafy, přehled metod) | hotovo, chybí ruční test na platformách |
| 9 | Protokol: export HTML a PDF (tisk) | hotovo v češtině; angličtina a export CSV chybí |
| 10 | PWA offline, balení (Capacitor, Tauri), testy na zařízeních | PWA hotová a nasazená, balení a testy na zařízeních chybí |
| 11 | Validace, dokumentace, release 1.0 | průběžně |

## Rizika

- iOS PWA může vyklízet cache: export/import projektu, Capacitor.
- Aplikace nefunguje z `file://` (ES moduly, service worker): pro provoz bez serveru je potřeba balení nebo sloučení do jednoho souboru.
- Přesnost Shapiro-Wilka a exaktních rozdělení: testy proti R/SciPy.
- Výkon permutací pro n > 20 a numerické integrace u Tukeyho testu: výpočty blokují rozhraní, řešením je Web Worker nebo Monte Carlo.
- Nesrovnalosti v podkladech: v MM_1.7 permutační p = (2+1)/(252+1) vs. exaktní 2/252; u Wilcoxona n=6 uvedeno Wkrit = 0.
