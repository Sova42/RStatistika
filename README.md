# RStatistika

Balíček statistických metod pro vyhodnocení měření. Autor: Zdeněk Řehoř, Katedra optiky, Přírodovědecká fakulta Univerzity Palackého v Olomouci. Určeno pro volné využití.

Cross-platform (PWA) aplikace pro statistické zpracování CSV dat. Průvodce (wizard) podle typu úlohy a velikosti vzorku vybere vhodný test, ověří jeho předpoklady a vytvoří protokol. Běží v prohlížeči na Windows, Linux, macOS, Android i iOS. Data se zpracovávají lokálně a aplikace nenačítá žádné externí knihovny.

**Živá verze:** https://sova42.github.io/RStatistika/

Cíl projektu: vývoj aplikace pro statistické zpracování dat pro různé operační systémy. 
Metodika vychází z výukových materiálů (předmět Metody měření, UP Olomouc).

## Stav

Verze 1.7.0 (`package.json`, `src/version.js`). Statistické jádro je pokryté automatickými testy, které porovnávají výsledky se SciPy a statsmodels a s příklady z podkladů. Online i offline verze jsou ručně ověřené na Windows, macOS, Linuxu a Androidu; iOS zatím ověřen nebyl. PWA má ikony (PNG a SVG) a je nasazená na GitHub Pages.

## Funkce

- Import CSV: automatická detekce oddělovače (`;`, tabulátor, `,`, `|`), desetinné čárky nebo tečky, uvozovek a BOM. Chybějící hodnoty (`NA`, `NaN`, prázdné pole) se počítají zvlášť.
- Organizace dat: přepínač „Ve sloupci“ / „Po řádcích“ pod přehledem načteného souboru. Při volbě „Ve sloupci“ (každý sloupec je jeden subjekt, jeho měření pod sebou) se data automaticky převedou na řádky (`transposeRows` v `src/csv.js`) a přehled i seznam proveditelných cílů se aktualizují.
- Popisná statistika: n, průměr, SD, minimum, kvartily, medián, maximum.
- Rozbor struktury souboru: po načtení aplikace vypíše, které cíle analýzy lze se souborem provést (a se kterými sloupci) a které ne a proč. Po volbě cíle předvybere vhodné sloupce. Pokud zvolený cíl soubor neumožňuje, zobrazí barevně odlišenou nápovědu s potřebnou strukturou, ukázkou hlavičky a vzorovým souborem ke stažení.
- Osm cílů analýzy: popis dat, jednovýběrový test (proti referenční hodnotě μ0), dvě nezávislé skupiny, párové srovnání, tři a více skupin, opakovaná měření (3 a více měření téhož subjektu), dvoufaktorové srovnání, souvislost dvou kategoriálních proměnných (kontingenční tabulka).
- Doporučená metoda je předvybraná, uživatel může zvolit jinou z nabídky „Ostatní metody“. Metody, které porušují některý předpoklad, jsou označené „s výhradou“. Tlačítko „Přehled metod“ zobrazí tabulku všech metod.
- Kontrola předpokladů: Shapiro-Wilk (u opakovaných měření a dvoufaktorové ANOVA na reziduích), Levene, Greenhouse-Geisserovo ε pro sféricitu, Dean-Dixonův Q-test na odlehlé hodnoty (n = 4–9).
- Testy: jednovýběrový, Welchův, Studentův a párový t-test, Mann-Whitney, Wilcoxonův test (jednovýběrový a párový), jednofaktorová ANOVA (Fisher, Welch, Brown-Forsythe), Kruskal-Wallis, ANOVA pro opakovaná měření s korekcí Greenhouse-Geisser, Friedmanův test, dvoufaktorová ANOVA (s interakcí i bez ní, součty čtverců typu III), exaktní permutační testy pro malé vzorky, Fisherův exaktní test (2 × 2) a χ² test nezávislosti, bootstrap (percentilový interval spolehlivosti a p-hodnota) a Bayesův faktor (JZS t-test) pro jeden výběr, páry a dvě skupiny.
- Post-hoc srovnání: Tukey HSD, Games-Howell, Dunnův test s Holmovou korekcí, párové permutační testy s Holmovou korekcí (po permutačním F-testu), u opakovaných měření párové testy s Holmovou korekcí, u dvoufaktorové ANOVA Tukey HSD na odhadnutých marginálních průměrech nebo jednoduché efekty, u kontingenční tabulky větší než 2 × 2 upravená standardizovaná rezidua s Bonferroniho korekcí.
- Grafy (SVG, bez knihoven): bodový graf všech měření, boxplot, histogram s křivkou normálního rozdělení, Q-Q graf.
- Protokol: export výsledků včetně grafů do samostatného HTML souboru a uložení do PDF přes tisk prohlížeče (A4).
- Vzorové soubory CSV z optometrie a fotometrie pro každou metodu (složka `examples/`). V „Přehledu metod“ je název metody odkazem ke stažení souboru a pod ním je uvedené nastavení kroku 2. Tlačítko „Stáhnout všechny příklady (ZIP)“ stáhne všechny soubory i s popisem `PRIKLADY.txt`; ZIP se skládá v prohlížeči a funguje i offline.
- Offline provoz přes service worker.
- Offline verze ke stažení: tlačítko „Stáhnout offline verzi“ stáhne ZIP s aplikací v jednom souboru `RStatistika.html` (styly, skripty i vzorové soubory uvnitř). Po rozbalení se otevře v prohlížeči z disku, bez serveru, internetu a instalace. Balíček sestavuje `npm run build:offline` (`tools/build-offline.mjs`) do složky `dist/`; při nasazení na GitHub Pages se sestaví automaticky.

## Rychlý start

Aplikace je statická, stačí ji servírovat přes HTTP (service worker a ES moduly nefungují z `file://`):

```
python -m http.server 8000
```

Poté otevřete `http://localhost:8000`, nahrajte CSV, zvolte cíl analýzy a sloupce a klikněte na „Vyhodnotit“.

Testy (Node.js 22 nebo novější, bez závislostí; běží na Windows, Linuxu i macOS):

```
npm test
```

## Formát vstupu

První řádek je záhlaví. Sloupec je číselný, pokud jsou všechny jeho neprázdné hodnoty čísla. Ostatní sloupce se berou jako kategoriální a hodí se jako sloupec se skupinami.

```
skupina;hodnota
A;7,1
A;9,8
B;9,2
B;11,6
```

Pro párové srovnání jsou potřeba dva číselné sloupce (např. `vsede;vleze`). Řádek s chybějící hodnotou v jednom z nich se vynechá.

## Jak wizard volí metodu

Malý vzorek znamená, že má méně než 10 měření: alespoň jedna skupina, jednovýběrový soubor, počet párů, počet osob (opakovaná měření) nebo celkový počet měření (dvoufaktorová ANOVA).

| Úloha | Malý vzorek (n < 10) | n ≥ 10, normalita nezamítnuta | n ≥ 10, normalita zamítnuta |
|---|---|---|---|
| Jednovýběrový test | permutační test se změnou znamének | jednovýběrový t-test | permutační test se změnou znamének |
| Dvě nezávislé skupiny | exaktní permutační test | Welchův t-test | Mann-Whitney |
| Párové srovnání | permutační test se změnou znamének | párový t-test | permutační test se změnou znamének |
| Tři a více skupin | permutační F-test | ANOVA, při nestejných rozptylech Welchova ANOVA | Kruskal-Wallis |
| Opakovaná měření | permutační test pro opakovaná měření | RM-ANOVA s korekcí Greenhouse-Geisser | Friedmanův test |

U kontingenční tabulky wizard doporučí Fisherův exaktní test, pokud jde o tabulku 2 × 2 a některá očekávaná četnost je menší než 5, jinak χ² test nezávislosti (u 2 × 2 s Yatesovou opravou). Bootstrap a Bayesův t-test wizard sám nedoporučuje, lze je zvolit v „Ostatních metodách“; bootstrap je při n < 8 označen jako nespolehlivý.

U dvoufaktorového srovnání rozhoduje jen to, zda jsou v každé kombinaci úrovní faktorů alespoň 2 měření. Pokud ano, wizard doporučí model s interakcí, jinak model bez interakce.

Po významném výsledku u tří a více skupin se automaticky zobrazí post-hoc srovnání: Tukey HSD (vyvážené skupiny, shodné rozptyly), Games-Howell (nestejná n nebo rozptyly, po Welchově nebo Brown-Forsytheově ANOVA), párové permutační testy s Holmovou korekcí (po permutačním F-testu) nebo Dunnův test (po Kruskal-Wallisově testu). U opakovaných měření se porovnají všechny dvojice měření párovými testy s Holmovou korekcí. U dvoufaktorové ANOVA se úrovně významného faktoru (alespoň 3 úrovně) porovnají Tukeyho testem na odhadnutých marginálních průměrech; při významné interakci se místo toho porovnají úrovně jednoho faktoru zvlášť v každé úrovni druhého (jednoduché efekty). U kontingenční tabulky větší než 2 × 2 ukážou upravená standardizovaná rezidua, které buňky se odchylují od nezávislosti. Při n < 10 wizard test normality záměrně vynechá, protože má velmi nízkou sílu (MM_1.9). Podrobnosti jsou v [docs/metody.md](docs/metody.md).

## Struktura repozitáře

```
index.html            vstupní stránka
manifest.webmanifest  PWA manifest
sw.js                 service worker (offline cache)
icons/                ikony PWA (PNG a SVG)
package.json          skripty npm test a npm run build:offline
tools/                build-offline.mjs: sestavení offline verze (dist/)
src/app.js            propojení rozhraní (načtení CSV, wizard, export)
src/csv.js            parser CSV a detekce typů sloupců
src/wizard.js         výběr metody a sestavení výsledku (analyze, suggestMethods)
src/methods.js        nabídka metod pro každý cíl, doporučení a výhrady
src/overview.js       přehled metod (tabulka s odkazy na příklady, stažení ZIP)
src/examples.js       vzorový soubor a nastavení pro každou metodu
src/structure.js      které cíle soubor umožňuje, potřebná struktura souboru pro každý cíl
src/zip.js            zápis ZIP archivu bez závislostí
src/styles.css        styly (overview.css pro přehled metod)
src/protocol.js       HTML tělo výsledku a protokol
src/charts.js         grafy v SVG
src/samples.js        výběr dat pro grafy podle cíle analýzy
src/stats/            statistické metody (bez závislosti na DOM)
test/                 automatické testy (node:test)
examples/             vzorové CSV soubory (optometrie, fotometrie), jeden pro každou metodu
docs/                 dokumentace
.github/workflows/    ci.yml (testy) a pages.yml (nasazení)
LICENSE               GNU GPL v3
```

## Nasazení

Aplikaci na GitHub Pages nasazuje workflow `.github/workflows/pages.yml`. Při každém pushi do `main` spustí testy a pokud projdou, sestaví offline verzi a zkopíruje do `_site` `RStatistika-offline.zip`, `index.html`, `manifest.webmanifest`, `sw.js`, `LICENSE` a složky `icons`, `src` a `examples`. V nastavení repozitáře musí být u Pages zvolený zdroj „GitHub Actions“. Při změně souborů aplikace je potřeba zvýšit číslo verze cache v `sw.js`, jinak prohlížeč může další dobu používat staré soubory.

## Omezení

- Mann-Whitney používá normální aproximaci s opravou na shody, Kruskal-Wallis χ² aproximaci. U velmi malých vzorků je nahrazuje permutační test.
- Rozdělení studentizovaného rozpětí (Tukey, Games-Howell) se počítá numerickou integrací. Odchylka od SciPy je u p-hodnot pod 2·10⁻⁵.
- Dean-Dixonův test má kritické hodnoty jen pro n = 4–9 a α = 0,05.
- Tukey a Games-Howell předpokládají přibližnou normalitu, kterou lze při n < 10 těžko ověřit.
- Nezávislost měření (např. obě oči jednoho pacienta) aplikace nemůže zkontrolovat, plyne z designu studie.
- PDF vzniká jen tiskem z prohlížeče, přímý export do souboru PDF chybí.
- Dvoufaktorová ANOVA nemá neparametrickou alternativu. Jednoduché efekty se při významné interakci počítají jen jedním směrem (úrovně faktoru s více úrovněmi v každé úrovni druhého faktoru); opačný směr dá záměna faktorů.
- Fisherův exaktní test je jen pro tabulku 2 × 2 (Fisher-Freeman-Halton pro větší tabulky chybí). Bootstrap používá percentilový interval (BCa chybí). Bayesův faktor má pevné apriorní rozdělení (Cauchy, r = 0,707). Úplný plánovaný rozsah je v [docs/metody.md](docs/metody.md).
- `index.html` z repozitáře nefunguje otevřením z disku (`file://`), protože ES moduly a service worker vyžadují HTTP. Pro provoz z disku slouží offline verze (`RStatistika.html`).

## Licence

Copyright (C) 2026 Sova42 (Owl42)

Tento program je svobodný software: můžete ho šířit a upravovat podle podmínek GNU General Public License ve verzi 3, vydávané Free Software Foundation. Pozdější verze licence se neuplatňují (SPDX: `GPL-3.0-only`). Program je šířen v naději, že bude užitečný, ale bez jakékoli záruky. Úplné znění je v souboru [LICENSE](LICENSE) (originál v angličtině).
