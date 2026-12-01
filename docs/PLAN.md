# RStatistika – plán práce

## Technologie
- Web aplikace (PWA, TypeScript), offline přes service worker; balení Capacitor (iOS/Android), volitelně Tauri (desktop).
- Statistické jádro vlastní TypeScript ve Web Workeru; Pyodide volitelně jako referenční kontrola.
- Validace proti R/SciPy a příkladům z přednášek MM_1.4–MM_1_10.

## Etapy
0. Kostra projektu (Vite, TS, Vitest, CI) – 1 týden
1. Datová vrstva: CSV import, typy sloupců, IndexedDB – 1–2 týdny
2. Jádro I: rozdělení, popisná statistika, nejistoty – 2 týdny
3. Předpoklady: SW, AD, KS, Levene, Q-test, grafy – 2 týdny
4. Parametrické testy a ANOVA – 2 týdny
5. Neparametrické a exaktní/permutační testy – 3 týdny
6. Bootstrap, Bayes, odhady z rozpětí – 2 týdny
7. Wizard (n, normalita, symetrie, odlehlé hodnoty, párovost, počet skupin) – 2 týdny
8. UI (volba metody, auto/ruční režim, grafy) – 3 týdny
9. Protokol a interpretace CZ/EN, export HTML/PDF/CSV – 2 týdny
10. PWA offline, Capacitor, Tauri, testy na zařízeních – 2 týdny
11. Validace, dokumentace, release 1.0 – 2 týdny

## Rizika
- iOS PWA může vyklízet cache: export/import projektu, Capacitor.
- Přesnost SW a exaktních rozdělení: testy proti R/SciPy.
- Výkon permutací pro n > 20: Web Worker a Monte Carlo.
- Nesrovnalosti v podkladech: v MM_1.7 permutační p = (2+1)/(252+1) vs. exaktní 2/252; u Wilcoxona n=6 uvedeno Wkrit = 0.
