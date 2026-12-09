# Metody RStatistiky

Dokument má dvě části. První popisuje metody, které jsou už implementované, a pravidla, podle kterých mezi nimi wizard vybírá. Druhá je katalog celého plánovaného rozsahu podle výuky.

Všechny metody jsou v `src/stats/` a nezávisí na DOM. Wizard (`src/wizard.js`) je spojuje do rozhodovacího postupu.

## Zdroje pravidel

Katalog metod vychází z podkladů Vyuka/MM_1.2–MM_1.10. Podklady MM_1.6 a MM_1.7 byly načteny jen částečně.

| Dokument | Co z něj wizard používá |
|---|---|
| MM_1.4 | Postup testování hypotéz, Shapiro-Wilk pro n do 50, parametrický test při p ≥ 0,05, jinak neparametrická alternativa |
| MM_1.9 | Pro n < 10 nevyužívat test normality ani bootstrap, použít exaktní permutační testy, Dean-Dixonův Q-test na hrubé chyby, zobrazit všechna měření |
| MM_1.10 | Volba metody pro tři a více skupin (ANOVA + Tukey, permutační F, Welchova ANOVA + Games-Howell), nestejná n a rozptyly, nezávislost měření |

Podklady MM_1.5 a 1.7 se při tvorbě wizardu nepodařilo načíst, takže z nich wizard nevychází.

### Vhodnost metod podle velikosti výběru

| Metoda | n = 5–8 | n = 10–20 | n > 30 |
|---|---|---|---|
| Exaktní permutační test | ideální | vhodný | Monte Carlo |
| Dean-Dixon, rozpětí | ideální | omezeně | nevhodný |
| Bayes s priorem | velmi vhodný | vhodný | vhodný |
| Bootstrap | nespolehlivý | s opatrností | spolehlivý |
| Testy normality a chí-kvadrát | nepoužitelné | nízká síla | vhodné |
| t-test | jen při normalitě | vhodný | ideální |

---

# Část 1: Implementované metody

## Popisná statistika

n, počet chybějících hodnot, průměr, výběrová SD (jmenovatel n − 1), minimum, maximum a kvartily metodou typu 7 (shodně s R a SciPy).

## Kontrola předpokladů

- **Shapiro-Wilk** (`assumptions.js`): Roystonův algoritmus (AS R94) pro 3 ≤ n ≤ 5000. Wizard ho používá jen při n ≥ 10.
- **Levene** (`assumptions.js`): varianta s mediánem (Brown-Forsythe), tedy ANOVA na absolutních odchylkách od mediánu skupiny.
- **Dean-Dixonův Q-test** (`outliers.js`): testuje nejnižší a nejvyšší hodnotu, kritické hodnoty pro α = 0,05 a n = 4–9. Slouží jen jako upozornění, hodnoty se automaticky nevyřazují.

## Dvě nezávislé skupiny

- **Exaktní permutační test** (`smallsample.js`): rozdíl průměrů, oboustranně. Pokud je počet přeskupení nejvýše 200 000, projdou se všechna. Jinak Monte Carlo s 20 000 iteracemi a pevným seedem, aby byl výsledek opakovatelný.
- **Welchův t-test** (`tests.js`).
- **Mann-Whitney** (`tests.js`): normální aproximace s opravou na kontinuitu a na shody.

## Párové srovnání

- **Párový t-test** (`tests.js`).
- **Permutační test se změnou znamének** (`exact.js`): statistikou je součet rozdílů. Pro n ≤ 16 se projde všech 2ⁿ kombinací, jinak Monte Carlo. Vrací oboustrannou i jednostrannou p-hodnotu. Při méně než 6 nenulových párech nelze oboustranně dosáhnout p < 0,05.

## Tři a více skupin

- **Jednofaktorová ANOVA** (`tests.js`): vrací F, stupně volnosti, p a součty čtverců, ze kterých se počítá η².
- **Welchova ANOVA** (`posthoc.js`): Welchova korekce stupňů volnosti pro nestejné rozptyly.
- **Permutační F-test** (`exact.js`): statistikou je Σ(součet skupiny)²/nⱼ, což je monotónní funkce F. Všechna přeskupení se prochází, pokud jich je nejvýše 1,5 milionu. Jinak Monte Carlo.
- **Kruskal-Wallis** (`assumptions.js`): s opravou na shody a χ² aproximací.

## Post-hoc srovnání

Zobrazují se, pokud je celkový test významný.

- **Tukey HSD** (`posthoc.js`): Tukey-Kramer pro nestejná n, intervaly spolehlivosti. Používá rozdělení studentizovaného rozpětí, které je implementované numerickou integrací.
- **Games-Howell** (`posthoc.js`): Welchovy stupně volnosti pro každou dvojici, studentizované rozpětí.
- **Dunnův test** (`dunn.js`): rozdíly průměrných pořadí, oprava na shody, p-hodnoty z normálního rozdělení a Holmova korekce.

| Situace | Post-hoc |
|---|---|
| ANOVA nebo permutační F, vyvážené skupiny, shodné rozptyly | Tukey HSD |
| Nestejná n nebo rozptyly | Games-Howell |
| Kruskal-Wallis | Dunn |

Při n < 10 je test shody rozptylů jen informativní, takže o volbě rozhoduje hlavně vyváženost skupin.

## Velikost efektu

Rozdíl průměrů a Cohenovo d (dvě skupiny), průměr rozdílů a dz (páry), η² (tři a více skupin).

## Ověření

Automatické testy porovnávají výsledky s referencemi. Referenční hodnoty byly spočítané ve SciPy 1.13 a statsmodels a v testech jsou zapsané jako konstanty.

| Metoda | Reference |
|---|---|
| t-testy, Mann-Whitney, ANOVA, Kruskal-Wallis, Levene, Shapiro-Wilk | SciPy |
| Tukey HSD | `scipy.stats.tukey_hsd` a příklad v MM_1.10 (A vs. C p = 0,023) |
| Games-Howell | vlastní výpočet nad `scipy.stats.studentized_range` |
| Welchova ANOVA | `statsmodels.stats.oneway.anova_oneway` a příklad v MM_1.10 (p = 0,055) |
| Dunnův test a Holmova korekce | `scipy.stats.rankdata`, `scipy.stats.norm` a `statsmodels.stats.multitest` |
| Párový permutační test | příklad IOP v MM_1.9 (p = 4/64 a 2/64) |
| Dean-Dixonův test | příklad keratometrie v MM_1.9 (Q = 0,792) |
| Permutační F-test | nezávislý přesný výpočet ze všech 756 756 rozdělení (p = 0,0322) |

Kvůli numerické aproximaci funkce chyb (přesnost kolem 10⁻⁷) a integraci studentizovaného rozpětí odpovídají p-hodnoty referencím jen na přibližně 10⁻⁵. U velmi malých p-hodnot (pod 10⁻⁶) proto nejsou číslice spolehlivé.

---

# Část 2: Plánovaný rozsah

**M** znamená minimum z výuky, **D** doplněk.

- **A Import a příprava**: CSV (oddělovač, čárka, kódování), typy sloupců, chybějící hodnoty, zaokrouhlení dle nejistoty, hrubé chyby (M)
- **B Popisná statistika a nejistoty**: průměr, medián, SD, kvartily, SE, nejistota A/B, šíření nejistot, MNČ/regrese, FPC, rozdělení (Bernoulli, binomické, Poisson, rovnoměrné, normální), odhad z rozpětí (Lord), Hornův pivot (M); šikmost, špičatost, rozšířená nejistota (D)
- **C Předpoklady**: histogram, Q-Q, P-P, Shapiro-Wilk, Anderson-Darling, Kolmogorov-Smirnov, Levene, F-test, Bartlett, Dean-Dixon Q-test, varování u n < 10 (M); Jarque-Bera, Lilliefors, Grubbs, MAD (D)
- **D Parametrické testy**: Z, t jednovýběrový, pooled, Welch, párový, IS (M); velikost efektu, síla, plánování n, test podílu (D)
- **E ANOVA**: jednofaktorová, η², ω², Tukey HSD, Welchova ANOVA + Games-Howell, RM ANOVA, DOE 2^k (M); dvoufaktorová, Holm/Bonferroni, smíšené modely (D)
- **F Neparametrické**: Wilcoxon (1 výběr, signed-rank), Mann-Whitney, Kruskal-Wallis, Friedman, Hodges-Lehmann (M); Dunn, Nemenyi, Spearman, Kendall, znaménkový test (D)
- **G Permutační a exaktní**: permutační t, párový permutační, permutační F, Fisher 2×2, minimální dosažitelné p (M); permutační korelace, Fisher-Freeman-Halton (D)
- **H Bootstrap**: neparametrický, parametrický, blokový, IS percentilový/normální/bootstrap-t, varování pod n = 8 (M); BCa (D)
- **I Rozdělení a kategorie**: chí-kvadrát shody a nezávislosti, KS 1/2 výběr (M); fit rozdělení, McNemar (D)
- **J Bayes**: konjugovaný normální model (M); Beta-binomický, Bayes factor (D)
- **K Protokol**: identifikace, cíl, metody, data, výpočty, nejistoty, výsledky, grafy, závěr; zobrazit všechna data u n < 10, medián + R + přesný IS, velikost efektu, metoda volená předem
