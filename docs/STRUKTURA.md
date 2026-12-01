# RStatistika – struktura projektu

```
RStatistika/
  docs/            METODY.md PLAN.md STRUKTURA.md
  public/          manifest.webmanifest, sw.js, icons/
  src/
    core/          distributions/, descriptive, uncertainty, regression, fpc, ranks, rng
    methods/       assumptions/, parametric/, nonparametric/, permutation/, resampling/, bayes/, categorical/
    workers/       compute.worker.ts
    wizard/        features.ts, rules.ts, recommend.ts
    data/          csvParser.ts, columns.ts, storage.ts
    report/        templates cs/en, interpret.ts, exportHtml/Pdf
    ui/            screens, components, charts
    i18n/          cs.json, en.json
  tests/           reference/ (R/SciPy), lecture/ (příklady z MM_*)
  data-samples/
```

## Tok aplikace
Import CSV -> Wizard (doporučení se zdůvodněním) -> Volba metody -> Výpočet (auto/ruční) -> Protokol a interpretace.

## Pravidla wizardu
- n < 10: bez testu normality, exaktní permutační/Wilcoxon, Q-test, odhad z rozpětí; bootstrap pod n = 8 nedoporučit.
- n 10–30: SW + grafy; normalita -> Welch/párový t; jinak MW/Wilcoxon/permutační.
- n > 30: t-test/ANOVA, Welch výchozí.
- k >= 3: ANOVA+Tukey; nestejné rozptyly Welch+Games–Howell; nenormální KW/permutační F; opakování RM ANOVA/Friedman.
- 2x2 s E < 5: Fisher; jinak chí-kvadrát.
- Odlehlé hodnoty a asymetrie: medián, Hodges–Lehmann, pořadové testy.
