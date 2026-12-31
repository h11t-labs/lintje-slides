# Changelog

Wat er veranderde, per versie, de nieuwste bovenaan. Elke pull request, ook een kleine, schrijft
zijn regel in een eigen bestand in [`changes/`](changes/), `<nummer>-<titel>.md`, met zijn nummer
erachter: `(#12)`; `npm run release` zet ze hier bij elkaar. De opzet volgt
[Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) en de versies
[Semantic Versioning](https://semver.org/lang/nl/): de kopjes zijn de zes soorten van Keep a
Changelog in het Nederlands (Toegevoegd, Gewijzigd, Verouderd, Verwijderd, Opgelost, Beveiliging).
De markup is het contract: een indeling, een veld, een attribuut of een URL-parameter hernoemen
of verwijderen is een brekende wijziging en begint hier met **Brekend:**.

## [Unreleased]

## [0.7.2] - 2026-12-31

### Gewijzigd

- Lintje 0.30.3 in plaats van 0.30.2. Bestaande decks veranderen niet. (#54)

## [0.7.1] - 2026-12-30

### Gewijzigd

- Lintje 0.30.2 in plaats van 0.30.0. In een `horizontal-bar` en een `target-progress` staan namen en getallen precies op het midden van de balk, en het laatste label van een as blijft binnen de grafiek. (#53)

## [0.7.0] - 2026-12-25

### Toegevoegd

- Een reeks in een `grouped-bar` kan `"comparison": true` zijn: ze is dan grijs en hoeft geen kleur. (#52)

### Gewijzigd

- Lintje 0.30.0 in plaats van 0.29.0. Bestaande decks veranderen niet. (#52)
- Playwright 1.66.1 in plaats van 1.66.0, met Chromium 161: installeer de browser na het bijwerken één keer opnieuw met `npx playwright install chromium`. (#52)

## [0.6.0] - 2026-12-21

### Gewijzigd

- Lintje 0.29.0 in plaats van 0.26.0. De legenda van een `histogram` toont `thresholdLabel` en `medianLabel` zoals je ze schrijft en maakt er geen hoofdletter meer van: schrijf "Termijn 28 dagen" als je die wilt. (#50)

## [0.5.1] - 2026-12-15

### Gewijzigd

- Playwright 1.66.0 in plaats van 1.64.1, met Chromium 160: installeer de browser na het bijwerken één keer opnieuw met `npx playwright install chromium`. (#48)

## [0.5.0] - 2026-12-14

### Toegevoegd

- **Brekend:** de controle meldt staven die geen naam onder de as hebben, omdat hun naam niet past. Een bestaand deck kan daardoor een nieuwe melding krijgen en dus geen pdf. (#46)
- `alt=""` mag voor een foto die alleen sfeer geeft. (#42)
- `data-emblem` en `data-organisation` zijn gedocumenteerd; de controle meldt een embleem dat niet bij het thema hoort. (#42)
- De controle meldt opmaak op de dia zelf, losse tekst in een `<section>`, een ongeldige `data-focus`, kopcellen zonder `scope`, een tabel zonder rij, een label, bijschrift of voet op twee regels, een onbekend thema, grafieken met tekst als getal, een kleurcode of zonder description, en een deck zonder dia's. (#39)
- De sneltoetsen van één teken zijn uit te zetten in het venster Sneltoetsen. (#37)
- In een contrastthema zie je de huidige dia, de randen van kaarten, de opsommingstekens en de lijnen. (#37)
- De controle meldt een deck zonder `lang` op `<html>`. (#37)
- `NOTICE.md`: de copyrightregel en wat buiten de licentie valt. (#34)
- Dependabot stelt elke week een update voor van Lintje, Playwright en de acties. (#34)

### Gewijzigd

- Lintje 0.26.0 in plaats van 0.25.1: blauwe dia's zijn in donker voller van kleur, een vergelijking is in donker stiller dan de andere reeks, voortgang naar een doel heeft één kleur, en een norm of doel staat in de legenda. (#46)
- Een ontbrekend getal is ook `null` in `grouped-bar`, `stacked-bar`, `horizontal-bar`, `pie` en `target-progress`. (#46)
- Een dia bouwt zich alleen op bij één stap vooruit; terug, een sprong of het overzicht toont hem meteen. (#42)
- De stelling op een foto heeft een label als blokje, net als op blauw; het contact van de afsluiting met fotostrook staat op de marge; Sluiten in de sprekersweergave is even groot als Vorige en Volgende. (#42)
- De tabel Meldingen in de skill noemt elke melding van de controle en de opdracht; de catalogus zegt hoeveel punten of rijen een veld heeft; README, skill en CONTRIBUTING gebruiken één woord per ding. (#41)
- **Brekend:** `layouts.js` heeft de velden `name`, `ground` en `title` niet meer. (#41)
- CI test op Node 22, 24 en 26, en het deck en de bundel ook in WebKit. (#40)
- Een pagina zonder de twee regels van @lintje/slides meldt zich na een paar seconden in plaats van na vijftien. (#40)
- **Brekend:** de woordgrenzen van een aantal indelingen zijn lager, naar wat echt past (tussenpagina's, afsluitingen, half-indelingen, fotostrook, agenda, kerncijfers en pijlers). Een bestaand deck kan daardoor nieuwe meldingen krijgen en dus geen pdf. (#39)
- Elke fout geeft één melding die zegt wat er staat; een titel heet alleen de oorzaak als een korte titel het oplost. (#39)
- Titels breken in gelijke regels en lange samenstellingen breken af met een streepje. (#38)
- Ruimte en lettermaten in `slides.css` komen uit de tokens en de eigen typeschaal. (#38)
- Vensters van het deck praten alleen met hetzelfde adres. Letters werken ook met Shift en in het overzicht, en de schermlezer hoort welke dia het is. (#37)
- `serve` serveert alleen het project: geen andere Host, geen puntbestanden, geen symlinks naar buiten. (#35)
- De pdf is getagd, met taal en een bladwijzer per dia, en heeft de titel van het deck. (#35)
- `bundle` opent de bundel zelf zonder netwerk en schrijft hem niet als er iets ontbreekt. (#35)
- Een deck is elke `<section>` met de class `slide`, hoe ook geschreven; `serve` start ook zonder deck, en `--help` werkt na elke opdracht. (#35)
- De releaseworkflow geeft elke job alleen de rechten die hij nodig heeft, zet het pakket in een eigen job klaar op npm en zet het voorbeelddeck pas online na een geslaagde release. (#34)
- `npm run release` weigert een versie die niet hoger is, zet de werkmap terug bij een fout en laat de releasecommit zelf taggen. (#34)
- Lintje 0.25.1 in plaats van 0.13.2: een grafiek tekent op een beamer, in het overzicht en in de sprekersweergave even groot als op 1280 × 720. (#33)
- De README toont de titeldia van het voorbeelddeck en noemt Lintje en Lintje voor Zensical. (#32)
- Het voorbeelddeck gaat online bij een release (een versietag) in plaats van bij elke push naar `main`. (#31)

### Opgelost

- Jaren of uren als getal (`"labels": [2025, 2026]`) laten een grafiek niet meer vastlopen. (#46)
- De naam van een punt staat niet meer op de normlijn, en de kolommen van een heatmap zijn even breed. (#46)
- In Safari houdt de dia die je in het overzicht kiest zijn focus. (#40)
- Het grote nummer van een tussenpagina geeft geen valse melding meer; `slidesCheck()` in de console meet pas na de opkomst; de uitvoer zegt "1 dia". (#39)
- Een lijst die zelf het veld is (`<ul data-field>`), krijgt dezelfde opmaak als een lijst in het veld. (#38)
- Op blauw keren de opsommingstekens en nummers om; een `<mark>` is overal blauw, op blauw wit. (#38)
- plain-steps zonder resultaat en plain-quote-portrait zonder portret laten geen leeg vak meer achter. (#38)
- Op photo-wall blijft de titel op de eerste foto; op band-chart staat de bron direct onder de grafiek. (#38)
- In donker vallen de nummerblokjes niet meer weg op hun kaart. (#38)
- Enter op een knop van de balk in het overzicht drukt die knop; na het sluiten van het overzicht blijft de focus bij de dia. (#37)
- Een foto met `loading="lazy"` houdt het deck niet meer leeg. (#37)
- Zonder marge aan de gekozen kant staat de balk in de voet en wordt hij met de dia kleiner; hij ligt niet meer over het logo. (#37)
- De tegels en de focusring in het overzicht vallen niet meer onder de balk; de ring is die van Lintje. (#37)
- Ctrl+P drukt de vlakken af, ook vanuit het overzicht. (#37)
- In donker haalt de accentlijn op het lichte vlak 4,5:1. (#37)
- De sprekersweergave schuift bij 200 % zoom of in een smal venster. (#37)
- `serve` stopt niet meer bij een kapotte %-code of een foto met een % in de naam, en geeft een nette melding bij een bezette of ongeldige poort. (#35)
- Een decknaam die meer decks hebben, of een pad dat niet bestaat, kiest geen ander deck meer; decks met dezelfde naam overschrijven elkaars uitvoer niet. (#35)
- Een foto op een host die niet antwoordt, stopt alleen dat deck, met een melding. (#35)
- De bundel neemt alles van een deck mee: zonder `</body>` of `<head>`, een `src` zonder aanhalingstekens, `@import` en `url()` in een eigen `<style>`, een `rel="icon"` en de emblemen van elk thema. (#35)
- De sprekersweergave laadt `<lintje-button>` zelf, ook als het deck geen andere knop heeft. (#33)

## [0.4.0] - 2026-11-28

### Toegevoegd

- De skill noemt zes grafieksoorten erbij die op een dia passen: `target-progress`, `dumbbell`, `stacked-area`, `histogram`, `heatmap` en `scatter`, met wanneer en de vorm, en noemt de soorten die niet op een dia passen. Een tweede voorbeeld, `examples/sneller-beslissen.html`, toont ze gevuld. (#29)
- Drie indelingen voor een deck zonder foto's: `blue-divider`, een tussenpagina met het grote nummer en de titel wit op blauw, en `blue-title` en `blue-closing`, de titeldia en de afsluiting op het blauwe vlak zonder fotoplek. (#28)
- `check --sheet` zet alle dia's van een deck genummerd in één png, `out/<deck>-overzicht.png` (in donker `out/<deck>-dark-overzicht.png`), om de volgorde en de afwisseling van de ondergronden in één blik te zien. (#27)
- Het voorbeelddeck staat online op <https://h11t-labs.github.io/lintje-slides/>: een workflow zet bij elke push naar `main` de bundel op GitHub Pages, en de README linkt ernaar. (#26)

### Gewijzigd

- Een grafiek met een verkeerde vorm (ongeldige JSON, een onbekende soort, een ontbrekende lijst of een ontbrekend getal) is een melding bij zijn dia in plaats van "fout in de pagina", en de pagina loopt niet meer vast. (#29)

## [0.3.0] - 2026-11-27

### Toegevoegd

- De balk met knoppen kan ook boven, links of rechts staan: `data-controls="top"`, `"left"` of `"right"` op `<body>` voor het hele deck, of `?controls=left` achter de URL voor één keer. Links en rechts staan de knoppen onder elkaar. De controle meldt een waarde die geen plek is. (#23)
- Tests voor de controle, het deck, de opdracht en de releasescripts; `npm test` draait ze, ook in CI. (#19)

### Gewijzigd

- De balk met knoppen staat in de marge onder de dia als het scherm die heeft, en anders in de band van de voet: hij ligt niet meer over de bronregel of de voet. De knoppen hebben geen eigen rand meer en staan samen in één kader; de sprekersweergave heeft een eigen icoon. (#22)
- De meldingen van `?check` staan net boven de voet, zodat de voet en de balk leesbaar blijven. (#22)
- Het overzicht dimt de andere dia's niet meer: de rand en het gevulde nummer wijzen de dia aan waar je bent. (#22)
- De sprekersweergave is opnieuw ingedeeld. De kop toont de naam van het deck, de dia waar je bent en de duur als groot cijfer; Vorige, Volgende en Sluiten zijn knoppen met een woord, en Reset is een link boven de duur, die hem op nul zet. De volgende dia staat klein onder de huidige, met zijn titel ernaast, en de notities hebben de hele rechterkolom. (#22)
- Vier indelingen blijven niet meer half leeg bij korte tekst: de opsomming in de band staat als groep in het midden, de tijdlijn van de planning staat in het midden van het vlak met grotere tekst, en het vak van de agenda en de twee vakken van voor-en-na zijn zo hoog als hun inhoud. (#21)
- In donker is het gekleurde vlak het gedempte blok van Lintje, in plaats van de primaire kleur zelf. Elk thema haalt daarmee het contrast; in het thema Defensie stond kleine witte tekst op oranje. (#21)
- Op de slotdia met fotostrook begint het blauwe vlak onder het logo, zodat het lint vrij staat. (#21)
- De momenten van de planning nemen samen hoogstens 48 woorden in plaats van 60: met de grotere tekst past er minder. Een deck dat daar meer woorden had, krijgt nu een melding. (#21)
- De meldingen van de controle op de dia (`?check`) zijn mededelingen van Lintje, naast elkaar; het veld met de fout heeft een dunne foutlijn (#13)
- Eén oorzaak geeft één melding in de controle: te veel woorden en tekst die niet past in hetzelfde veld, dezelfde melding voor meerdere punten, en alles wat een te lange titel of tekst van de dia duwt, staan elk in één regel (#13)

### Opgelost

- De sprekersweergave heeft een knop om te sluiten. (#22)
- Een titel van meer regels duwt in de halve indelingen en bij de stappen de tekst omlaag, in plaats van eroverheen te lopen. (#21)
- Bij de stappen en de planning tekent de verbindingslijn mee met de onderdelen, in plaats van er in één keer te staan terwijl de nummers nog binnenkomen. (#21)
- De controle meldt een titel die boven uit de blauwe band loopt: `de titel past niet`. (#19)
- De controle telt de woorden van twee elementen die in de markup tegen elkaar staan (`</h3><p>`) niet meer als één woord. Een veld dat net binnen zijn grens leek te blijven, kan nu een melding geven. (#19)
- Met `?check` geeft `window.slidesCheck()` dezelfde meldingen als zonder: de markering van een eerdere melding telt niet als opmaak in de inhoud. (#19)
- Een veld met een ander aantal punten dan de indeling geeft alleen die melding, niet ook `passen niet: maak de tekst korter`. Of de punten passen, meet de controle als het aantal klopt. (#19)

## [0.2.0] - 2026-11-27

### Toegevoegd

- `lintje-slides bundle`: een deck als één los HTML-bestand dat zonder server of internet opent, met alleen de onderdelen van Lintje die het deck tekent. (#11)
- Notities bij een dia (`<aside data-notes>`) en een sprekersweergave in een tweede venster (`S`): de huidige en de volgende dia, de notities, de tijd en de duur, synchroon met het deck. Een knop en de toets `?` tonen de sneltoetsen. (#10)

## [0.1.0] - 2026-11-26

### Toegevoegd

- De eerste versie: presentaties in HTML in de nieuwe Rijkshuisstijl, met dertig indelingen in vijf ondergronden, een controle van elke dia, en een pdf in licht en donker.
- De opdracht `lintje-slides` met `serve`, `check` (met `--images` een png per dia) en `pdf`, met `--dark` voor de donkere versie. Hij werkt op elk deck in een project en levert de versie van Lintje die bij het pakket hoort.
- Presenteren in de browser: bladeren met toetsen en een clicker, knoppen die infaden als de muis beweegt, een overzicht van alle dia's (toets O), licht of donker (toets D, `?mode=dark`) en volledig scherm. Elke dia komt rustig in beeld, behalve bij minder beweging.
- Een skill voor een AI-assistent, `skills/lintje-slides/`: de werkwijze van verhaallijn tot pdf, welke indeling bij welke boodschap past, goed gebruik van tekst, cijfers, grafieken en foto's, de vorm van een grafiek per soort en de velden van elke indeling. (#1)

[unreleased]: https://github.com/h11t-labs/lintje-slides/compare/v0.7.2...HEAD
[0.7.2]: https://github.com/h11t-labs/lintje-slides/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/h11t-labs/lintje-slides/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/h11t-labs/lintje-slides/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/h11t-labs/lintje-slides/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/h11t-labs/lintje-slides/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/h11t-labs/lintje-slides/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/h11t-labs/lintje-slides/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/h11t-labs/lintje-slides/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/h11t-labs/lintje-slides/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/h11t-labs/lintje-slides/releases/tag/v0.1.0
