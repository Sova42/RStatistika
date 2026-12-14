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
- **Normalita reziduí**: u opakovaných měření se Shapiro-Wilk počítá na reziduích po odečtení průměru osoby a průměru měření (`rmResiduals` v `models.js`), u dvoufaktorové ANOVA na reziduích od průměrů buněk.
- **Sféricita** (`models.js`): Greenhouse-Geisserovo ε, zobrazuje se informativně u opakovaných měření.
- **Dean-Dixonův Q-test** (`outliers.js`): testuje nejnižší a nejvyšší hodnotu, kritické hodnoty pro α = 0,05 a n = 4–9. Slouží jen jako upozornění, hodnoty se automaticky nevyřazují.

## Jeden soubor proti referenční hodnotě

- **Jednovýběrový permutační test** (`exact.js`): test se změnou znamének na odchylkách od μ0, stejný algoritmus jako u párového srovnání.
- **Jednovýběrový t-test** (`models.js`).
- **Jednovýběrový Wilcoxonův test** (`variants.js`): pořadí absolutních odchylek od μ0. Bez shod a pro n ≤ 25 přesné rozdělení, jinak normální aproximace s opravou na shody a na kontinuitu. Nulové odchylky se vynechávají.

## Dvě nezávislé skupiny

- **Exaktní permutační test** (`smallsample.js`): rozdíl průměrů, oboustranně. Pokud je počet přeskupení nejvýše 200 000, projdou se všechna. Jinak Monte Carlo s 20 000 iteracemi a pevným seedem, aby byl výsledek opakovatelný.
- **Welchův t-test** (`tests.js`).
- **Studentův t-test** (`variants.js`): sdružený rozptyl, předpokládá shodné rozptyly. V nabídce je „s výhradou“, pokud Levenův test shodu rozptylů zamítne.
- **Mann-Whitney** (`tests.js`): normální aproximace s opravou na kontinuitu a na shody.

## Párové srovnání

- **Párový t-test** (`tests.js`).
- **Permutační test se změnou znamének** (`exact.js`): statistikou je součet rozdílů. Pro n ≤ 16 se projde všech 2ⁿ kombinací, jinak Monte Carlo. Vrací oboustrannou i jednostrannou p-hodnotu. Při méně než 6 nenulových párech nelze oboustranně dosáhnout p < 0,05.
- **Wilcoxonův párový test znaménkových pořadí (signed-rank)** (`variants.js`): stejný výpočet jako jednovýběrový Wilcoxonův test, aplikovaný na rozdíly párů.

## Tři a více skupin

- **Jednofaktorová ANOVA** (`tests.js`): vrací F, stupně volnosti, p a součty čtverců, ze kterých se počítá η².
- **Welchova ANOVA** (`posthoc.js`): Welchova korekce stupňů volnosti pro nestejné rozptyly.
- **Brown-Forsytheova ANOVA** (`variants.js`): robustní alternativa Welchovy ANOVA pro nestejné rozptyly, jen na volbu uživatele.
- **Permutační F-test** (`exact.js`): statistikou je Σ(součet skupiny)²/nⱼ, což je monotónní funkce F. Všechna přeskupení se prochází, pokud jich je nejvýše 1,5 milionu. Jinak Monte Carlo.
- **Kruskal-Wallis** (`assumptions.js`): s opravou na shody a χ² aproximací.

## Opakovaná měření (3 a více měření téhož subjektu)

Data jsou v širokém formátu: řádek je osoba, každé měření je jeden sloupec. Osoby s chybějící hodnotou se vynechají.

- **Permutační test pro opakovaná měření** (`models.js`): přeskupuje hodnoty uvnitř každé osoby, statistikou je součet čtverců součtů sloupců. Všechna přeskupení se prochází, pokud jich je nejvýše 1 milion, jinak Monte Carlo. Doporučený pro n < 10 osob.
- **ANOVA pro opakovaná měření** (`models.js`): F test s korekcí stupňů volnosti Greenhouse-Geisser, parciální η². Nekorigovaný výsledek se uvádí jako reference.
- **Friedmanův test** (`models.js`): pořadí uvnitř každé osoby, oprava na shody, χ² aproximace, Kendallovo W.

## Dvoufaktorové srovnání

- **Dvoufaktorová ANOVA** (`models.js`): regresní model s kódováním součtem nula a součty čtverců typu III, takže funguje i pro nevyvážený návrh. Model s interakcí vyžaduje alespoň 2 měření v každé kombinaci úrovní, model bez interakce stačí s jedním. Výsledkem je tabulka ANOVA s parciálním η² a tabulka průměrů v buňkách, po významném výsledku post-hoc srovnání (viz níže). Neparametrická alternativa zatím není.

## Kategoriální data (kontingenční tabulka)

Dva sloupce se značkami kategorií, každý řádek je jeden subjekt; aplikace sestaví tabulku četností (`categorical.js`).

- **Fisherův exaktní test** (`categorical.js`): tabulka 2 × 2, oboustranná p-hodnota jako součet pravděpodobností hypergeometrických tabulek, které nejsou pravděpodobnější než pozorovaná (shodně se `scipy.stats.fisher_exact`), poměr šancí. Doporučený, pokud je některá očekávaná četnost menší než 5.
- **χ² test nezávislosti** (`categorical.js`): Pearsonův test pro libovolnou tabulku, u 2 × 2 s Yatesovou opravou (shodně se `scipy.stats.chi2_contingency`). Upozorní, pokud je víc než 20 % očekávaných četností pod 5. Cramérovo V.
- Protokol obsahuje pozorované četnosti, řádková procenta a očekávané četnosti.

## Bootstrap

Neparametrický bootstrap s 10 000 převzorkováními a pevným seedem (`resampling.js`, Efron a Tibshirani 1993). Wizard ho nedoporučuje sám, lze ho zvolit v „Ostatních metodách“. Při n < 8 je označen jako nespolehlivý (MM_1.9).

- **Bootstrap průměru** (jeden výběr) a **průměru rozdílů** (páry): percentilový interval spolehlivosti (1 − α) a p-hodnota testu H0: μ = μ0 ze souboru posunutého na průměr μ0.
- **Bootstrap rozdílu průměrů** (dvě skupiny): převzorkování uvnitř skupin, percentilový interval a p-hodnota z obou skupin posunutých na společný průměr (alg. 16.2).

## Bayesův t-test

JZS Bayesův faktor (Rouder et al. 2009) s Cauchyho apriorním rozdělením velikosti efektu, škála r = √2/2 (shodně s výchozím nastavením R BayesFactor), numerická integrace (`bayes.js`). Pro jeden výběr, páry (na rozdílech) a dvě skupiny (sdružený rozptyl). Výsledek je BF10 a BF01 se slovní interpretací podle Lee a Wagenmakers (2013): nad 3 středně silný doklad pro H1, pod 1/3 pro H0. Na rozdíl od p-hodnoty umí doložit i shodu. Wizard ho nedoporučuje sám; předpokládá přibližnou normalitu.

## Post-hoc srovnání

Zobrazují se, pokud je celkový test významný.

- **Tukey HSD** (`posthoc.js`): Tukey-Kramer pro nestejná n, intervaly spolehlivosti. Používá rozdělení studentizovaného rozpětí, které je implementované numerickou integrací.
- **Games-Howell** (`posthoc.js`): Welchovy stupně volnosti pro každou dvojici, studentizované rozpětí.
- **Dunnův test** (`dunn.js`): rozdíly průměrných pořadí, oprava na shody, p-hodnoty z normálního rozdělení a Holmova korekce.
- **Párové permutační testy** (`posthoc.js`, `pairwisePermutation`): exaktní permutační test rozdílu průměrů pro každou dvojici skupin (při více než 200 000 přeskupeních Monte Carlo), Holmova korekce. Po permutačním F-testu, takže post-hoc stejně jako celkový test nepředpokládá normalitu.
- **Tukey HSD pro dvoufaktorovou ANOVA** (`posthoc.js`, `twoWayPostHoc`): kontrasty v lineárním modelu (stejné kódování jako ANOVA), reziduální rozptyl a stupně volnosti celého modelu, studentizované rozpětí. Bez významné interakce porovná úrovně významného faktoru s alespoň 3 úrovněmi na odhadnutých marginálních průměrech (průměr predikcí přes úrovně druhého faktoru; u nevyváženého návrhu se liší od prostých průměrů). Při významné interakci (model s interakcí) porovná úrovně faktoru s více úrovněmi zvlášť v každé úrovni druhého faktoru (jednoduché efekty, Tukeyho rodina = jedna úroveň druhého faktoru), shodně s R `emmeans`: `pairs(emmeans(m, ~ A | B))`. Bez opakování v buňkách (blokový návrh) se faktor s více úrovněmi považuje za blok (subjekty) a jeho úrovně se neporovnávají.
- **Upravená standardizovaná rezidua** (`categorical.js`, `adjustedResiduals`): po významném testu tabulky větší než 2 × 2 reziduum (O − E) / √(E (1 − ř/n) (1 − s/n)) (Haberman 1973) pro každou buňku, p-hodnota z normálního rozdělení s Bonferroniho korekcí na počet buněk. Kladné reziduum znamená víc pozorování, než odpovídá nezávislosti.

| Situace | Post-hoc |
|---|---|
| ANOVA, vyvážené skupiny, shodné rozptyly | Tukey HSD |
| Permutační F-test | párové permutační testy, Holmova korekce |
| Nestejná n nebo rozptyly, Welchova nebo Brown-Forsytheova ANOVA | Games-Howell |
| Kruskal-Wallis | Dunn |
| Permutační test pro opakovaná měření | párové permutační testy, Holmova korekce |
| RM-ANOVA | párové t-testy, Holmova korekce |
| Friedman | párové Wilcoxonovy testy, Holmova korekce |
| Dvoufaktorová ANOVA, významný hlavní efekt (≥ 3 úrovně), interakce nevýznamná | Tukey HSD na odhadnutých marginálních průměrech |
| Dvoufaktorová ANOVA, významná interakce | Tukey HSD, jednoduché efekty |
| χ² test, tabulka větší než 2 × 2 | upravená standardizovaná rezidua, Bonferroniho korekce |

Při n < 10 je test shody rozptylů jen informativní, takže o volbě rozhoduje hlavně vyváženost skupin.

## Velikost efektu

Rozdíl průměrů a Cohenovo d (dvě skupiny), průměr rozdílů a dz (páry a jednovýběrový test, kde rozdíl je odchylka od μ0), η² (tři a více skupin), parciální η² (opakovaná měření a dvoufaktorová ANOVA), Kendallovo W (Friedmanův test), Cramérovo V a poměr šancí (kontingenční tabulka), standardizovaná velikost efektu δ (Bayesův t-test).

## Ověření

Automatické testy porovnávají výsledky s referencemi. Referenční hodnoty byly spočítané ve SciPy 1.13 a statsmodels a v testech jsou zapsané jako konstanty.

| Metoda | Reference |
|---|---|
| t-testy (včetně jednovýběrového a Studentova), Mann-Whitney, ANOVA, Kruskal-Wallis, Levene, Shapiro-Wilk, Wilcoxon, Friedman | SciPy |
| Brown-Forsytheova ANOVA | `statsmodels` (F, df2), SciPy `f.sf` (p) |
| RM-ANOVA s korekcí Greenhouse-Geisser | `statsmodels` a vlastní výpočet ε |
| Dvoufaktorová ANOVA (typ III, vyvážený i nevyvážený návrh) | `statsmodels` |
| Permutační test pro opakovaná měření | úplné vyčerpání přeskupení v Pythonu |
| Tukey HSD | `scipy.stats.tukey_hsd` a příklad v MM_1.10 (A vs. C p = 0,023) |
| Games-Howell | vlastní výpočet nad `scipy.stats.studentized_range` |
| Welchova ANOVA | `statsmodels.stats.oneway.anova_oneway` a příklad v MM_1.10 (p = 0,055) |
| Dunnův test a Holmova korekce | `scipy.stats.rankdata`, `scipy.stats.norm` a `statsmodels.stats.multitest` |
| Tukey HSD pro dvoufaktorovou ANOVA (marginální průměry, jednoduché efekty, vyvážený i nevyvážený návrh) | lineární model v NumPy (jiné kódování) a `scipy.stats.studentized_range` |
| Upravená standardizovaná rezidua | NumPy a `scipy.stats.norm` |
| Párový permutační test | příklad IOP v MM_1.9 (p = 4/64 a 2/64) |
| Dean-Dixonův test | příklad keratometrie v MM_1.9 (Q = 0,792) |
| Permutační F-test | nezávislý přesný výpočet ze všech 756 756 rozdělení (p = 0,0322) |
| Fisherův exaktní test | `scipy.stats.fisher_exact` (oboustranný i jednostranné, poměr šancí) |
| χ² test nezávislosti, Cramérovo V | `scipy.stats.chi2_contingency`, `scipy.stats.contingency.association` |
| JZS Bayesův faktor | R BayesFactor (data sleep: BF10 = 17,25888) a numerická integrace `scipy.integrate.quad` |
| Bootstrap | `scipy.stats.bootstrap` (percentilový interval, shoda v rámci Monte Carlo chyby) |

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
