# RStatistika

Cross-platform (PWA) aplikace pro statistické zpracování CSV dat.

## Cíl
Vývoj aplikace pro statistické zpracování dat pro různé operační systémy (Windows, Linux, macOS, Android, iOS) – bez instalace, běží v prohlížeči a funguje offline.

## Funkce (plán)
- Import CSV (výběr oddělovače, kódování, desetinné čárky)
- Průvodce (wizard): popis dat -> volba metody -> výsledky
- Metody: popisná statistika, testy normality, t-test, ANOVA, neparametrické testy, malé vzorky (n < 10)
- Protokol: export výsledků (HTML/PDF)

## Struktura
```
index.html           vstupní stránka
manifest.webmanifest PWA manifest
sw.js                service worker (offline)
src/app.js           start aplikace, wizard
src/csv.js           načtení CSV
src/stats/           statistické metody
src/styles.css       styly
docs/                podklady a návrh
```

## Spuštění
```
python -m http.server 8000
```
Poté otevřete http://localhost:8000.

## Licence
Doplnit.
