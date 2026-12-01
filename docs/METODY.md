# RStatistika – seznam metod

Zdroj: Vyuka/MM_1.2–MM_1_10. M = minimum z výuky, D = doplněk. MM_1.6 a MM_1.7 byly načteny jen částečně.

- A Import a příprava: CSV (oddělovač, čárka, kódování), typy sloupců, chybějící hodnoty, zaokrouhlení dle nejistoty, hrubé chyby (M)
- B Popisná statistika a nejistoty: průměr, medián, SD, kvartily, SE, nejistota A/B, šíření nejistot, MNČ/regrese, FPC, rozdělení (Bernoulli, binomické, Poisson, rovnoměrné, normální), odhad z rozpětí (Lord), Hornův pivot (M); šikmost, špičatost, rozšířená nejistota (D)
- C Předpoklady: histogram, Q-Q, P-P, Shapiro–Wilk, Anderson–Darling, Kolmogorov–Smirnov, Levene, F-test, Bartlett, Dean–Dixon Q-test, varování u n < 10 (M); Jarque–Bera, Lilliefors, Grubbs, MAD (D)
- D Parametrické testy: Z, t jednovýběrový, pooled, Welch, párový, IS (M); velikost efektu, síla, plánování n, test podílu (D)
- E ANOVA: jednofaktorová, eta2, omega2, Tukey HSD, Welchova ANOVA + Games–Howell, RM ANOVA, DOE 2^k (M); dvoufaktorová, Holm/Bonferroni, smíšené modely (D)
- F Neparametrické: Wilcoxon (1 výběr, signed-rank), Mann–Whitney, Kruskal–Wallis, Friedman, Hodges–Lehmann (M); Dunn, Nemenyi, Spearman, Kendall, znaménkový test (D)
- G Permutační a exaktní: permutační t, párový permutační, permutační F, Fisher 2x2, minimální dosažitelné p (M); permutační korelace, Fisher–Freeman–Halton (D)
- H Bootstrap: neparametrický, parametrický, blokový, IS percentilový/normální/bootstrap-t, varování pod n = 8 (M); BCa (D)
- I Rozdělení a kategorie: chí-kvadrát shody a nezávislosti, KS 1/2 výběr (M); fit rozdělení, McNemar (D)
- J Bayes: konjugovaný normální model (M); Beta-binomický, Bayes factor (D)
- K Protokol: identifikace, cíl, metody, data, výpočty, nejistoty, výsledky, grafy, závěr; zobrazit všechna data u n < 10, medián + R + přesný IS, velikost efektu, metoda volená předem.

## Matice vhodnosti podle n (n = 5–8 / 10–20 / > 30)
- Exaktní permutační: ideální / vhodný / Monte Carlo
- Dean–Dixon, rozpětí: ideální / omezeně / nevhodný
- Bayes s priorem: velmi vhodný / vhodný / vhodný
- Bootstrap: nespolehlivý / s opatrností / spolehlivý
- Testy normality a chí-kvadrát: nepoužitelné / nízká síla / vhodné
- t-test: jen při normalitě / vhodný / ideální
