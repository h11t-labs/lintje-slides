---
name: lintje-slides
description: Presentatie maken, aanpassen of controleren met @lintje/slides — dia's in HTML in de Rijkshuisstijl, met een indeling per dia, een controle (`lintje-slides check`) en een pdf. Ook voor een verhaallijn, een indeling kiezen of meldingen van de controle oplossen.
---

# Een presentatie met @lintje/slides

Een presentatie is één HTML-bestand. Elke dia is een `<section>` met de naam van een **indeling**
en de inhoud in benoemde velden. Hoe de dia eruitziet, komt uit de indeling: jij schrijft alleen
tekst, foto's en data, en kiest per dia de indeling die bij de **boodschap** past. Start elke
opdracht in de map van het project, waar `node_modules/@lintje/slides` staat: `lintje-slides`
serveert die map als `/`, dus een pad dat met `/` begint, telt vanaf daar en een ander pad vanaf
het deck. Een foto staat in die map: een puntbestand of een symlink die de map uit wijst, serveert
hij niet.

## Werkwijze

1. **Schrijf de verhaallijn.** Bepaal per dia één boodschap en schrijf die als titel: een
   bewering die de zaal kan onthouden ("Na het herschrijven bellen minder mensen"), niet een
   onderwerp ("Telefoontjes"). Klaar als de titels achter elkaar gelezen het hele verhaal
   vertellen, zonder de dia's.
2. **Kies per dia een indeling** met [Een indeling kiezen](#een-indeling-kiezen), en zoek de velden
   ervan op in [`layouts.md`](layouts.md). Klaar als elke dia een indeling heeft waarvan de
   velden vol raken met wat je te zeggen hebt.
3. **Schrijf het deck.** Kopieer `node_modules/@lintje/slides/examples/begrijpelijke-brieven.html`
   naar bijvoorbeeld `decks/<naam>.html`: daarin staat elke indeling één keer, gevuld, in een
   hoeveelheid tekst die past. Houd per dia de sectie van zijn indeling, in jouw volgorde, en
   vervang de inhoud. De foto's van het voorbeeld komen niet mee, de plaatshouder van het portret wel: geef elke `<img>` meteen een
   eigen foto, of kies een indeling zonder foto (zie [Goed gebruik](#goed-gebruik), zonder foto's).
4. **Controleer.** Draai `npx lintje-slides check decks/<naam>.html --sheet --images` en los elke
   melding op ([Meldingen](#meldingen)). Bekijk daarna eerst `out/<naam>-overzicht.png`, alle
   dia's genummerd naast elkaar: de volgorde, en of de ondergronden wisselen zoals
   [Goed gebruik](#goed-gebruik) vraagt. Dan elke png in `out/<naam>/`, voor de details: de
   controle ziet niet of een dia half leeg is, een titel op één woord breekt of een foto het
   verkeerde deel toont. Klaar als de controle `in orde` zegt **en** je het overzicht en elke png
   hebt bekeken en goedgekeurd.
5. **Exporteer** met `npx lintje-slides pdf decks/<naam>.html`, en met `--dark` voor de donkere
   versie. `npx lintje-slides bundle decks/<naam>.html` maakt `out/<naam>.html`: het deck als
   één los bestand dat zonder server opent, om te mailen of mee te nemen; de opdracht opent hem
   eerst zelf zonder netwerk en schrijft hem niet als er dan iets misgaat. Bekijken in de browser
   kan met `npx lintje-slides serve`. Heet een ander deck in het project ook zo, geef dan het pad:
   met alleen de naam kiest de opdracht er geen, en de uitvoer krijgt de map erbij
   (`out/decks-<naam>.pdf`).

## Het bestand

```html
<!doctype html>
<html lang="nl" data-theme="rijksoverheid" data-style-version="new" data-mode="light">
  <head>
    <meta charset="UTF-8" />
    <title>Begrijpelijke brieven</title>
    <link rel="stylesheet" href="/node_modules/@lintje/slides/src/slides.css" />
    <script type="module" src="/node_modules/@lintje/slides/src/slides.js"></script>
  </head>
  <body data-date="21 oktober 2026">
    <section class="slide" data-layout="plain-three-cards" data-chapter="1 Waarom">
      <h1>Een brief die niet begrepen wordt, kost twee keer</h1>
      <div data-field="cards">
        <ul>
          <li><h3>Kop</h3><p>Eén zin.</p></li>
          …
        </ul>
      </div>
    </section>
  </body>
</html>
```

- **`<title>`** is de naam van de presentatie; hij staat links in de voet van elke dia. Hij mag
  langer zijn dan de titel op de titeldia, die op één regel moet passen: hoogstens ongeveer
  twintig tekens. De rest gaat in de ondertitel, die zelf hoogstens twee regels is.
- **`data-date`** op `<body>` staat rechts in de voet, vóór het dianummer. De titeldia toont hem
  niet vanzelf: zet hem daar in het veld `speaker`.
- **`data-theme`** is de organisatie: `rijksoverheid`, `marechaussee`, `defensie`, `landmacht`,
  `marine` of `luchtmacht`. Het embleem op de eerste en de laatste dia volgt het thema.
- **`data-organisation`** op `<body>` is de naam naast het embleem, als die anders is dan die van
  het thema, zoals een dienst of directie (`data-organisation="Dienst Voorbeeld"`). Het embleem zelf
  hoort bij het thema: `data-emblem` op `<body>` mag alleen het embleem van het thema noemen
  (`embleem-rijksoverheid` bij `rijksoverheid`), en de controle meldt een ander. Laat het weg.
- **`data-controls`** op `<body>` zet de balk met knoppen op een andere plek dan onder: `top`,
  `left` of `right`. Laat het weg, tenzij de spreker erom vraagt; `?controls=left` achter de URL
  doet hetzelfde voor één keer. Zonder marge aan die kant staat de balk toch onderaan in de voet.
- **`data-style-version="new"`** op `<html>` tekent de nieuwe Rijkshuisstijl. Zonder tekent Lintje
  de eerdere huisstijl, tot Lintje 1.0.0 de standaard, met andere hoeken en een ander blauw: laat
  het staan.
- **`data-mode="light"`** is de beginstand van het deck; `?mode=dark` achter de URL en de toets D
  wisselen naar donker. Zet `dark` alleen als het deck voor een donkere zaal is.
- **`lang="nl"`** op `<html>` is de taal van het deck, voor een screenreader en de pdf; de
  controle meldt een deck zonder.
- **`data-chapter`** op de eerste dia van een hoofdstuk zet het hoofdstuk in de voet, tot een dia
  een ander zet; `data-chapter=""` zet het uit, zoals op de agenda en de samenvatting. De tekst
  staat letterlijk in de voet: een nummer en één of twee woorden (`data-chapter="2 Aanpak"`); de
  controle meldt een voet op twee regels. Zet het op de tussenpagina die het hoofdstuk opent.
- De voet, het embleem, de nummers in kaarten en stappen en de opsommingstekens zet het pakket
  erbij.

## Een indeling kiezen

Kies op wat de dia moet doen. De velden en de grenzen staan in [`layouts.md`](layouts.md).

| de dia moet… | indeling |
|---|---|
| openen | `photo-title`, of `blue-title` zonder foto; altijd de eerste |
| zeggen wat er komt (vanaf een deck van een stuk of tien dia's) | `plain-agenda` |
| een hoofdstuk openen | `photo-divider`; zonder passende foto `blue-divider` of `plain-divider` |
| drie gelijkwaardige punten geven | `plain-three-cards`; `blue-three-points` als de titel een stelling is die moet blijven hangen |
| een kern met de punten die hem dragen | `band-list`; met de kern als kaart ernaast `plain-key-card` |
| een kern met drie pijlers eronder | `plain-three-pillars` |
| één getal laten tellen | `half-key-figure` |
| drie getallen samen | `plain-three-figures` |
| een verloop of een vergelijking in cijfers tonen | `band-chart` |
| precieze waarden laten opzoeken, tot zes rijen | `band-table` |
| een werkwijze in stappen | `plain-steps` (drie of vier) |
| momenten in de tijd | `plain-schedule` (vier, met een eindpunt) |
| twee keuzes naast elkaar, met een voorstel | `plain-two-columns` (rechts is het voorstel) |
| oud tegenover nieuw | `plain-before-after` |
| iemand citeren | `plain-quote-portrait` met portret, `photo-quote` op een foto |
| de zaal laten reageren | `blue-statement`, of `photo-statement` op een foto |
| tekst met een foto | `half-photo-right`, `half-photo-left`; met twee foto's `half-two-photos` |
| één zin op een beeld dat het verhaal draagt | `photo-panel` |
| een plek of werkveld laten zien | `photo-wall` |
| samenvatten wat de zaal onthoudt | `blue-summary`, aan het eind |
| afsluiten | `photo-closing-block`, `photo-closing-panel` of `blue-closing-photo-strip`; zonder foto `blue-closing`; altijd de laatste |

## Goed gebruik

- **Een verhaallijn heeft een vaste vorm**: titeldia, agenda, per hoofdstuk een tussenpagina met
  daarachter de inhoud, de samenvatting, de afsluiting. Reken op ongeveer één inhoudsdia per
  minuut spreektijd; de titeldia, de agenda, de tussenpagina's en de afsluiting tellen niet mee.
- **De titel draagt de boodschap; de velden bewijzen hem.** Een kaart, punt of stap is één
  gedachte. Laat de punten van een lijst op dezelfde manier beginnen, en houd elk punt op één of
  twee regels.
- **Kies de indeling die vol raakt.** De grenzen in `layouts.md` zijn een maximum dat past, met
  alle velden en de titel tegelijk op hun grens; het voorbeeld laat de goede hoeveelheid zien:
  schrijf rond die lengte. Staat een vak in de png minder dan half
  vol, kies dan een indeling met minder vakken (een stelling, een kerncijfer, een paneel op een
  foto) of zeg meer.
- **Wissel van ondergrond**: foto (`photo-…`), vlak (`plain-…`), band (`band-…`), blauw
  (`blue-…`) en half (`half-…`); elk is een eigen ondergrond, ook de band met zijn blauwe kop.
  Drie inhoudsdia's achter elkaar op dezelfde ondergrond lezen als één lange dia; een
  tussenpagina breekt de reeks al. Bewaar blauw voor wat
  de zaal moet onthouden (hooguit één inhoudsdia per hoofdstuk en de samenvatting), een foto om
  te rusten, de band voor data. Een blauwe tussenpagina telt daar niet bij, maar zet de dia erna
  niet op blauw.
- **Een getal heeft een eenheid en een vergelijking**: "120 telefoontjes per 1.000 brieven, was
  210". Het grote getal in `<strong>` is hoogstens vijf tekens (`87%`, `1,4`, `120`); de eenheid
  ("miljoen euro") staat in de `<h3>` eronder. Noem de bron in het veld `source` of in het bijschrift. Ontbrekende cijfers laat je weg
  of noem je; een 0 betekent nul.
- **Een grafiek zegt één ding, en de titel zegt wat.** Geef de reeks die het zegt een kleur en de
  vergelijking grijs (`"color": "var(--color-chart-secondary)"`): oud tegenover nieuw is een
  `grouped-bar` met twee reeksen, de oude grijs. Een lijn toont een verloop in de tijd, staven
  vergelijken categorieën, liggende staven passen bij lange labels. De vorm per soort staat onder
  [Grafieken](#grafieken).
- **Een foto draagt iets**: de plek, de mensen, het werk waar het over gaat, uit de beeldbank van
  de organisatie. Kies er een met ruimte rond het onderwerp; `data-focus="x y"` houdt een ander
  deel in beeld dan het midden, in procenten (`data-focus="60 30"`).
- **Zonder foto's** kies je indelingen zonder foto: `blue-title` en `blue-closing` voor de
  titeldia en de afsluiting, `blue-divider` of `plain-divider` in plaats van `photo-divider`,
  `blue-statement` in plaats van `photo-statement`, `plain-three-figures` in plaats van
  `half-key-figure`. Kies de tussenpagina op een andere ondergrond dan de dia ervoor en erna:
  `blue-divider` tussen dia's op het vlak of de band, `plain-divider` naast een dia op blauw. Zo
  wisselt een deck zonder foto's even goed van ondergrond als een met foto's. Komt er later nog
  een foto, zet dan op zijn plek de grijze plaatshouder
  `/node_modules/@lintje/slides/examples/photos/placeholder.svg`, met de alt-tekst "Plaats voor
  een foto", en meld wie het deck krijgt dat die foto nog moet komen.
- **Licht of donker**: licht voor een zaal met daglicht en voor de pdf om te delen, donker voor een
  donkere zaal of een groot scherm. Beide komen uit hetzelfde deck (`?mode=dark`, `--dark`).

## Regels voor de inhoud

- **Elke dia heeft één `<h1>`**, hoogstens 16 woorden; `layouts.md` noemt de indelingen met een
  kleinere grens, zoals de tussenpagina's, de afsluitingen en de half-indelingen. Al het andere
  staat in een element met `data-field`, met een veldnaam van de indeling.
- **Een veld dat niet verplicht is, mag weg**: de indeling sluit dan aan. Zonder `result` nemen
  de stappen van `plain-steps` de hele breedte, zonder `portrait` staat de naam onder het citaat.
- **De opmaak komt uit de indeling.** Schrijf geen `style` en geen `class` in de inhoud of op de
  `<section>`, behalve `class="slide"`; de enige uitzondering is `data-focus` op een foto. Een andere opmaak is een andere indeling.
- **In een tekstveld** staan `<p>`, `<ul>`/`<ol>` met `<li>`, `<h3>`, `<h4>`, `<strong>`, `<em>`,
  `<a>`, `<br>` en `<mark>`; `layouts.md` zegt per veld welke. Een `<ul>` krijgt vierkante opsommingstekens, een
  `<ol>` genummerde blokjes; een lijst één niveau dieper mag, in een `<li>`.
- **Een foto** is een `<img>` met een alt-tekst die zegt wat erop staat. Geeft een foto alleen
  sfeer en zegt hij niets wat de dia nodig heeft, dan krijgt hij `alt=""`: een screenreader slaat
  hem over. Twijfel je, beschrijf hem; een foto zonder `alt` meldt de controle. Zet de bestanden naast
  het deck (`decks/photos/`) en verwijs er relatief naar (`src="photos/plein.jpg"`).
- **Een grafiek** is een `<lintje-chart>` met zijn data als JSON erin, met een `description` die
  de cijfers in woorden zegt. Een variabele krijgt een kleur bij naam (`"sky-blue"`,
  `"dark-yellow"`, …), nooit een kleurcode; bij twee of meer variabelen elk een eigen. `chart.kind`
  is een van de soorten onder [Grafieken](#grafieken). De knoppen om te vergroten en te
  downloaden zet het pakket zelf uit.
- **Een tabel** heeft een `<caption>`, kopcellen met `scope` en hoogstens zes rijen. Een kolom met
  alleen getallen lijnt vanzelf rechts uit.
- **Notities voor de spreker** staan in een `<aside data-notes>` als laatste in de dia, met
  `<p>`, `<ul>`/`<ol>` en `<strong>`. Ze zijn geen veld: de zaal ziet ze nooit, alleen de
  sprekersweergave. Schrijf er wat je wilt zeggen, niet wat al op de dia staat.
- **Schrijf Nederlands**, in de taal van de zaal: B1 als het publiek breed is.

## Grafieken

De grafiek staat in het veld `chart` van `band-chart`, als JSON in een `<script>`:

```html
<div data-field="chart">
  <lintje-chart>
    <script type="application/json">
      {
        "description": "Telefoontjes per maand, oud en nieuw formulier: januari 4.300 en 2.900, …",
        "chart": { "kind": "grouped-bar", "labels": ["Jan", "Feb"], "series": [ … ] }
      }
    </script>
  </lintje-chart>
</div>
```

De vorm van `chart` hangt af van de soort; de controle meldt een verkeerde vorm bij zijn dia, ook
een getal dat ontbreekt of tekst waar een getal hoort. Een ontbrekend getal is `null`, nooit 0:
bij staven, delen en vlakken staat er dan "geen gegevens", een lijn breekt af, een vak van een
`heatmap` blijft leeg en een punt valt weg.
`node_modules/@lintje/slides/examples/sneller-beslissen.html` toont de zes soorten onder `pie`
gevuld, `begrijpelijke-brieven.html` een `grouped-bar`.

| soort | wanneer | vorm |
|---|---|---|
| `bar` | één reeks per categorie | `"labels": [...]`, `"values": [...]`, `"color"` |
| `grouped-bar` | twee of drie reeksen naast elkaar, zoals oud en nieuw | `"labels": [...]`, `"series": [{ "label", "values": [...], "color" }]`; een vergelijking heeft `"comparison": true` in plaats van `"color"` en is dan grijs |
| `stacked-bar` | delen van een geheel per categorie | als `grouped-bar`, zonder `"comparison"` |
| `line` | een verloop in de tijd | `"labels": [...]`, `"series": [{ "label", "values": [...], "color" }]`; `null` voor een ontbrekend punt |
| `horizontal-bar` | categorieën met lange namen, gerangschikt | `"rows": [{ "label", "value" }]`, `"color"` |
| `pie` | twee tot vier delen van één geheel | `"segments": [{ "label", "value", "color" }]` |
| `target-progress` | een paar onderdelen tegen één doel, in procenten; tot vijf | `"target": 80`, `"rows": [{ "label", "value" }]`, `"color"`; alle staven hebben één kleur en het doel is de lijn |
| `dumbbell` | één maat per groep op twee momenten, als de verandering de boodschap is; vijf of zes groepen | `"fromLabel": "2025"`, `"toLabel": "2026"`, `"rows": [{ "label", "from", "to" }]`, `"color"`, `"unit"` |
| `stacked-area` | de delen van één totaal door de tijd, als het totaal de boodschap is; twee of drie delen | `"labels": [...]`, `"series": [{ "label", "values": [...] }]`, één `"color"` voor allemaal: de delen krijgen zijn tinten |
| `histogram` | hoe waarden over klassen vallen, zoals doorlooptijden, met de mediaan of een termijn; tot vijf klassen | `"bins": [{ "from", "to", "count" }]` (`"to": null` voor een open laatste klasse), `"label"`, `"axisTitle"`, `"xTitle"`, `"unit"`, `"median"`, `"medianLabel"`, `"threshold"`, `"thresholdLabel"`; de legenda toont beide labels zoals je ze schrijft |
| `heatmap` | één waarde over twee indelingen, zoals dag en dagdeel, als één vak eruit springt; tot drie rijen en vijf kolommen | `"columnLabels": [...]`, `"rowLabels": [...]`, `"values": [[...], ...]` met een rij per `rowLabels`, `"unit"` |
| `scatter` | of twee maten samenhangen, met een punt per eenheid en zijn naam; tot acht punten | `"axisTitle"`, `"xTitle"`, `"series": [{ "label", "color", "points": [{ "label", "x", "y" }] }]`, `"namedPoints"` met de naam van elk punt, `"threshold"`, `"thresholdLabel"` |

Eén reeks mag, met een eigen kleur; grijs is alleen voor een vergelijking ernaast. `"axisTitle"`
noemt de eenheid langs de as. Staven hebben hoogstens zes categorieën met korte namen: past een
naam niet, dan laat Lintje namen onder de as weg, en de controle meldt welke. Neem bij lange
namen `horizontal-bar`. Draai bij een grafiek de controle ook met `--dark --images` en bekijk de
donkere png. Meer velden staan in Lintje, dat het pakket meebrengt:
`node_modules/lintje/dist-elements/types/components/shared/charts/shared/types.d.ts`.

Lintje kent ook soorten die **niet op een dia passen**: ze vragen van dichtbij lezen, en de
controle meldt ze.

- `dual-axis`: twee schalen; waar de lijn de staven kruist, kiest de schaal en niet de data. Neem
  twee dia's, of een `line` als beide maten dezelfde eenheid hebben.
- `radar`: loopt van de dia, en met `"small"` zijn de assen te klein. Neem `horizontal-bar` of
  `grouped-bar`.
- `treemap`: de kleine vakken verliezen hun getal. Neem `pie` of `horizontal-bar`.
- `sankey`: de stromen kruisen, en in donker verdwijnen ze bijna. Neem `stacked-bar`.

## Meldingen

De controle geeft per dia één regel per oorzaak. Een `…` staat voor wat de melding zelf invult: een
veld, een getal of een pad.

### Het deck

| melding | wat je doet |
|---|---|
| `geen <section class="slide"> gevonden` | Elke dia is een `<section class="slide">`: kijk of de klasse goed gespeld is. |
| `het deck heeft geen taal` | Zet `lang="nl"` op `<html>`, zoals in het sjabloon. |
| `data-theme="…" bestaat niet` | Neem een thema uit [Het bestand](#het-bestand); zonder het goede thema staat er geen embleem en een ander blauw. |
| `data-emblem="…" is niet het embleem van het thema …` | Haal `data-emblem` weg: het embleem volgt `data-theme`. Een andere naam ernaast zet je met `data-organisation`. |
| `data-controls="…" bestaat niet` | Neem `bottom`, `top`, `left` of `right`, of haal het attribuut weg. |
| `data-chapter="…" past niet in de voet` | Een nummer en één of twee woorden; zie [Het bestand](#het-bestand). |
| `de <title> past niet in de voet` | Hetzelfde voor de naam van het deck, op een dia zonder hoofdstuk: kort de `<title>` in. |

### De vorm van de dia

| melding | wat je doet |
|---|---|
| `de dia heeft geen data-layout` of `onbekende indeling "…"` | Zet op de `<section>` de naam van een indeling uit [`layouts.md`](layouts.md), letterlijk. |
| `de dia heeft één <h1> als titel, nu …` of `de titel is een <h1>, nu een <h2>` | Geef de dia precies één `<h1>`, direct in de `<section>`. |
| `de titel is leeg` | Schrijf de boodschap van de dia in de `<h1>`; ook een titel die de indeling verbergt, zoals bij `photo-quote`, telt voor het overzicht en de screenreader. |
| `veld "…" ontbreekt` | Voeg het veld toe; `layouts.md` zegt wat erin hoort. |
| `"…" is geen veld van …` | De melding noemt de velden die wel bestaan, of met `bedoel je "…"?` het veld dat je waarschijnlijk bedoelt. |
| `veld "…" staat er twee keer` | Elk veld staat één keer op een dia: voeg de twee samen, of haal er een weg. |
| `staan niet direct in de dia` of `staat niet direct in de dia` | Haal het element eromheen weg: elk veld staat direct in de `<section>`. |
| `<…> zonder data-field` of `tekst zonder data-field` | Zet het element of de losse tekst in een veld van de indeling, of haal het weg. |
| `<… style>` of `<… class>` | Haal de opmaak weg, ook van de `<section>` zelf (die heeft alleen `class="slide"`); wat de dia anders moet laten zien, is een andere indeling. |

### Velden en tekst

| melding | wat je doet |
|---|---|
| `veld "…" is een <…>, nu …` | Zet in het veld het element dat de indeling vraagt: een `<img>` voor een foto, een `<lintje-chart>` voor een grafiek, een `<table>` voor een tabel. |
| `<…> hoort niet in tekst` | Gebruik alleen de elementen van een tekstveld; kaarten en punten zijn een `<li>` in een `<ul>` of `<ol>`, geen `<div>`. |
| `heeft … punten, nu …` | Neem het aantal punten dat de indeling heeft (`3 punten` of `3 tot 5 punten`), of kies een andere. Of de punten passen, meet de controle pas als het aantal klopt. |
| `veld "…": hoogstens … woorden, nu …` | De tekst past nog, maar is langer dan de indeling toelaat: schrap woorden. |
| `de titel heeft hoogstens … woorden, nu …` | Kort de titel in; op de titeldia gaat de rest in de ondertitel. Met `: … vallen van de dia` erachter duwt de titel die velden weg: ze passen weer als de titel korter is. |

### Passen

| melding | wat je doet |
|---|---|
| `veld "…" past niet: maak de tekst korter`, ook met `past niet (… woorden, hoogstens …)` | Schrap woorden, of kies een indeling met meer ruimte. Een kleinere letter bestaat niet. Met de woorden erbij weet je hoeveel eraf moet. |
| `veld "…" past niet: maak de titel of de tekst korter` | De titel neemt de ruimte van het veld: met een korte titel past het wel. Kort de titel in, of het veld. |
| `een punt in "…" past niet` of `… punten in "…" passen niet` | Hetzelfde, voor de punten in dat veld die te lang zijn. |
| `de titel past niet: maak de tekst korter` | De titel is langer dan zijn vak, ook als hij binnen zijn woorden blijft: lange woorden vullen de blauwe band eerder. Kort hem in; met de woorden erbij staat er hoeveel eraf moet. |
| `veld "…" staat op één regel, nu op …: maak het korter` | Een label, zoals een bron, staat op één regel: schrap woorden tot het past. |
| `in "…" is langer dan één regel` of `in "…" zijn langer dan één regel` | Een bijschrift is een kort label onder de foto: een plek of een naam. |
| `veld "number" past niet: maak het korter` | Het nummer van een tussenpagina is een nummer: `1`, `2`, niet een woord. |
| `veld "number" raakt …` | Het grote nummer van de tussenpagina krijgt de ruimte die de titel en de tekst eronder overlaten: kort een van beide in. |
| `… valt van de dia` of `… vallen van de dia` | Met `: maak de titel korter` duwt de titel de genoemde velden en punten weg, ook een foto: met een korte titel passen ze weer. Met `: maak de tekst korter` staan de velden op hun plek, maar is de tekst erin te lang voor de dia: schrap woorden. Staat er `(40 woorden, hoogstens 30)` bij een veld, dan is dat veld de oorzaak. |

### Foto's

| melding | wat je doet |
|---|---|
| `de foto heeft een alt-tekst, nu geen` | Beschrijf wat er op de foto staat, of zet `alt=""` als de foto alleen sfeer geeft. |
| `de foto … laadt niet` | Zet het bestand op het pad uit `src`, of zet de plaatshouder op zijn plek. |
| `data-focus="…" is geen plek` | Schrijf de plek in procenten, eerst van links en dan van boven: `data-focus="60 30"`. |
| `elke foto staat in een eigen <figure>, nu …` | Zet elke `<img>` van het veld in een `<figure>`, met een `<figcaption>` als het bijschrift erbij hoort. |
| `heeft … foto's, nu …` | Een beeldwand en een half beeld hebben een vast aantal foto's: neem dat aantal, of kies een andere indeling. |

### Grafiek

| melding | wat je doet |
|---|---|
| `veld "chart" is te hoog voor de dia: minder rijen of een andere soort` | De grafiek zelf is te groot voor zijn vak, wat de titel ook zegt: neem minder rijen of punten, of een soort die minder ruimte vraagt. |
| `veld "chart": de JSON is ongeldig` | Zoek de fout in de JSON: vaak een komma te veel of te weinig, of een aanhalingsteken dat ontbreekt. |
| `onbekende grafieksoort "…"`, `de grafiek heeft geen "kind"` of `de JSON heeft geen "chart"` | Zet in `"kind"` een soort uit [Grafieken](#grafieken), in het object `"chart"`. |
| `heeft een lijst in "…"`, `een getal in "…"`, `getallen in "…"` of `alleen getallen of null in "…"` | Het pad wijst de plek in `chart` aan (`"series[1].values"` is de tweede reeks): geef die de vorm uit [Grafieken](#grafieken). Een getal staat zonder aanhalingstekens; een ontbrekend getal is `null`. |
| `onder de as past geen naam bij …` | Die staven staan zonder naam op de dia, en niemand kan ze aanwijzen: maak de namen korter. Bij één reeks heeft `horizontal-bar` plek voor lange namen, en bij maanden of kwartalen past een `line`; bij meer reeksen neem je minder categorieën. |
| `"…" past niet op een dia; neem …` | Neem de soort die de melding noemt; [Grafieken](#grafieken) zegt waarom. |
| `de grafiek heeft geen "description"` | Schrijf in `"description"` wat de grafiek laat zien, met de cijfers in woorden: dat leest een screenreader. |
| `de kleur "…" in "…" is geen naam van Lintje` | Neem een kleur bij naam (`"sky-blue"`, `"dark-yellow"`, …), of `"var(--color-chart-secondary)"` voor het grijs van een vergelijking. |
| `zonder kleur (…)` | Geef elke reeks de kleur van haar variabele; een vergelijking krijgt het grijs, of `"comparison": true` bij een `line` of `grouped-bar`. |

### Tabel

| melding | wat je doet |
|---|---|
| `de tabel heeft een <caption>, nu geen` | Zet boven de rijen een `<caption>` die zegt wat de tabel laat zien. |
| `een <th> zonder scope` | Geef elke kopcel `scope="col"` (boven een kolom) of `scope="row"` (voor een rij). |
| `de tabel heeft geen rijen` | Zet de rijen in een `<tbody>`, of kies een andere indeling. |
| `hoogstens … rijen, nu …` | Neem de rijen die het verhaal dragen, of verdeel de tabel over twee dia's. |
| `veld "table" past niet: minder rijen of kortere cellen` | De tabel is hoger of breder dan zijn vak: neem minder rijen, of kortere woorden in de cellen. |

### De opdracht

Deze meldingen geeft `lintje-slides` zelf, voor of na het openen van het deck.

| melding | wat je doet |
|---|---|
| `fout in de pagina …` | Een script op de pagina gooit een fout; tussen haakjes staat de oorzaak. Een deck heeft geen eigen scripts nodig: alleen de twee regels van het pakket in de `<head>`. |
| `laadt niet als deck; … is er niet` | Het pad van een script klopt niet: neem de twee regels uit [Het bestand](#het-bestand) letterlijk over en draai de opdracht in de map van het project. |
| `laadt niet als deck; staan de twee regels van @lintje/slides in de <head>?` | De twee regels ontbreken: zet ze in de `<head>`. |
| `laadt niet binnen 30 s; wacht nog op …` | Wat erachter staat, antwoordt niet, vaak een foto op een andere host: zet hem naast het deck. |
| `geen deck gevonden` | Geef het pad van het deck, of start de opdracht in de map erboven. |
| `… bestaat niet` | Het pad of de naam van het deck klopt niet; met alleen een naam zoekt de opdracht een deck van die naam in de map en eronder. |
| `meer decks heten …` | Twee decks hebben dezelfde naam: geef het pad. |
| `… staat buiten deze map` | Start de opdracht in de map van het project, waar het deck in staat. |
| `geen pdf, eerst … oplossen` of `geen bundel, eerst … oplossen` | Los de meldingen eronder op; dan maakt de opdracht de pdf of de bundel. |
| `geen bundel, …` | De bundel kan iets niet meenemen: een bestand dat niet bestaat of buiten het project staat, of een foto van het web die niet komt. Zet het bestand in het project. Met `zonder server en netwerk gaat dit mis` laadt de bundel nog iets van buiten, of geeft hij een fout: de regels eronder zeggen wat. |
| `Chromium start niet` of `Playwright laadt niet` | Draai de regel die de melding noemt (`npx playwright install chromium` of `npm install`). |
| `… hoort niet bij …` | De optie bestaat niet bij die opdracht: `lintje-slides --help` noemt de opties. |
| `poort … is bezet` of `PORT moet een getal tot 65535 zijn` | Kies een andere poort met `PORT=5200`, of stop de server die er al draait. |

Eén oorzaak geeft één melding: wat de woorden, het vak en de punten van een veld zeggen, staat
in één regel. In de browser zet `?check` achter de URL dezelfde meldingen op de dia zelf.

## Presenteren

`npx lintje-slides serve` geeft de link naar elk deck. Bladeren gaat met de pijltjes, spatie of
een clicker; F is volledig scherm, O het overzicht van alle dia's, D licht of donker, S de
sprekersweergave: een tweede venster met de huidige en de volgende dia, de notities en de tijd, dat
gelijk loopt met het deck. ? toont alle sneltoetsen; daar zet de spreker de toetsen van één teken
(F, O, D, S, ?) ook uit, en dan werken alleen het bladeren en de knoppen. Het nummer van de dia staat in de URL (`#3`), dus een link opent op die
dia.
