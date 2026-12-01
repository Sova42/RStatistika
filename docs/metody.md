# Implementované metody

Všechny metody jsou v `src/stats/` a nezávisí na DOM. Wizard (`src/wizard.js`) je spojuje do rozhodovacího postupu.

## Zdroje pravidel

| Dokument | Co z něj wizard používá |
|---|---|
| MM_1.4 | Postup testování hypotéz, Shapiro-Wilk pro n do 50, parametrický test při p ≥ 0,05, jinak neparametrická alternativa |
| MM_1.9 | Pro n < 10 nevyužívat test normality ani bootstrap, použít exaktní permutační testy, Dean-Dixonův Q-test na hrubé chyby, zobrazit všechna měření |
| MM_1.10 | Volba metody pro tři a více skupin (ANOVA + Tukey, permutační F, Welchova ANOVA + Games-Howell), nestejná n a rozptyly, nezávislost měření |

Podklady MM_1.5 a 1.7 se při tvorbě nepodařilo načíst, takže z nich wizard nevychází.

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
