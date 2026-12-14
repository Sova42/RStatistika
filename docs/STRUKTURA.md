# RStatistika – struktura projektu

```
RStatistika/
  index.html              vstupní stránka (tři kroky: data, cíl, výsledek)
  manifest.webmanifest    PWA manifest
  sw.js                   service worker, seznam souborů pro offline cache
  icons/                  ikony PWA (PNG, SVG, maskable, apple-touch)
  src/
    app.js                rozhraní: načtení CSV, formulář, výsledek, export
    overview.js           přehled metod (tabulka s odkazy na příklady, ZIP), overview.css
    examples.js           vzorové soubory a nastavení pro jednotlivé metody
    zip.js                zápis ZIP archivu (bez komprese, bez závislostí)
    structure.js          proveditelné cíle podle struktury souboru, potřebná struktura pro cíl
    styles.css            styly
    csv.js                parser CSV, detekce oddělovače, desetinné čárky a typů sloupců
    wizard.js             cíle analýzy, suggestMethods, analyze
    methods.js            nabídka metod, doporučená metoda, výhrady
    protocol.js           HTML výsledku a protokolu
    charts.js             grafy v SVG
    samples.js            data pro grafy podle cíle
    stats/
      descriptive.js      průměr, SD, kvantily, souhrn
      distributions.js    t, F, normální rozdělení, neúplná beta
      extra.js            kvantil normálního rozdělení, χ²
      tests.js            Welch, párový t, Mann-Whitney, ANOVA
      variants.js         Student, Brown-Forsythe, Wilcoxon
      assumptions.js      Shapiro-Wilk, Levene, Kruskal-Wallis
      outliers.js         Dean-Dixonův Q-test
      smallsample.js      permutační test pro dvě skupiny
      exact.js            test se změnou znamének, permutační F
      posthoc.js          Tukey HSD, Games-Howell, Welchova ANOVA, párové permutační testy,
                          Tukey pro dvoufaktorovou ANOVA, renderPostHoc
      dunn.js             Dunnův test, Holmova korekce
      models.js           jednovýběrový t, RM-ANOVA, Friedman, permutační RM, dvoufaktorová ANOVA
      categorical.js      kontingenční tabulka, Fisherův exaktní test, χ² test nezávislosti,
                          upravená standardizovaná rezidua
      resampling.js       bootstrap průměru a rozdílu průměrů
      bayes.js            JZS Bayesův faktor pro t-testy
    version.js            číslo verze (shodné s package.json)
  tools/                  build-offline.mjs: sestavení offline verze do dist/ (není v gitu)
  test/                   automatické testy (node:test), popis v vyvoj.md
  examples/               vzorové CSV soubory, jeden pro každou metodu (optometrie, fotometrie)
  docs/                   metody.md, vyvoj.md, PLAN.md, STRUKTURA.md, Continue.md
  .github/workflows/      ci.yml (testy), pages.yml (nasazení na GitHub Pages)
```

## Tok aplikace

Import CSV → rozbor struktury (které cíle soubor umožňuje) → volba cíle (sloupce se předvyplní, u nevhodného cíle se ukáže potřebná struktura) → wizard doporučí metodu se zdůvodněním (lze zvolit jinou) → výpočet → výsledek, grafy a protokol (HTML, PDF tiskem).

## Pravidla wizardu

Implementovaná pravidla jsou v README (sekce „Jak wizard volí metodu“) a v [metody.md](metody.md). Shrnutí:

- n < 10: bez testu normality, exaktní permutační testy, Dean-Dixonův Q-test, zobrazit všechna měření.
- n ≥ 10: Shapiro-Wilk; při normalitě t-test nebo ANOVA (Welch při nestejných rozptylech), jinak Mann-Whitney, Kruskal-Wallis, Friedman nebo permutační test.
- k ≥ 3: ANOVA + Tukey HSD; nestejné rozptyly nebo n Welch + Games-Howell; nenormální Kruskal-Wallis + Dunn; malé n permutační F + párové permutační testy (Holm).
- Dvoufaktorová ANOVA: post-hoc Tukey HSD na odhadnutých marginálních průměrech, při významné interakci jednoduché efekty.
- Kontingenční tabulka větší než 2 × 2: post-hoc upravená standardizovaná rezidua (Bonferroni).
- Opakovaná měření: RM-ANOVA s korekcí Greenhouse-Geisser, Friedman, permutační test; post-hoc párové testy s Holmovou korekcí.

Plánovaná, zatím neimplementovaná pravidla:

- n < 10: odhad z rozpětí; bootstrap pod n = 8 nedoporučit.
- 2×2 s očekávanou četností E < 5: Fisherův exaktní test, jinak chí-kvadrát.
- Odlehlé hodnoty a asymetrie: medián, Hodges-Lehmann.
