# @lintje/slides

Presentaties in HTML met [Lintje](https://github.com/h11t-labs/lintje), in de nieuwe
Rijkshuisstijl. Een presentatie is één HTML-bestand. Elke dia kiest een van drieëndertig indelingen en
vult die met tekst, foto's en data. De opmaak komt uit de indeling, dus een mens en een agent
maken dezelfde dia's. Je presenteert in de browser en exporteert naar pdf, in licht en donker.

<p align="center">
  <a href="https://h11t-labs.github.io/lintje-slides/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/h11t-labs/lintje-slides/main/.github/assets/titeldia-donker.jpg" />
      <img src="https://raw.githubusercontent.com/h11t-labs/lintje-slides/main/.github/assets/titeldia.jpg" alt="De titeldia van het voorbeelddeck: een foto van de Ridderzaal met de titel Begrijpelijke brieven in een blauw blok, en het embleem van de Rijksoverheid erboven." width="880" />
    </picture>
  </a>
</p>

**[Bekijk het voorbeelddeck](https://h11t-labs.github.io/lintje-slides/)**, ook
[in donker](https://h11t-labs.github.io/lintje-slides/?mode=dark). Blader met de pijltjes; O is
het overzicht, D wisselt licht en donker, F is volledig scherm en S de sprekersweergave.

De drieëndertig indelingen staan in vijf ondergronden, naar het begin van hun naam: foto
(`photo-`), vlak (`plain-`), band (`band-`), blauw (`blue-`) en half (`half-`). De skill in
[`skills/lintje-slides/`](skills/lintje-slides/SKILL.md) beschrijft ze allemaal, met hun velden en wanneer je welke kiest.
[`examples/begrijpelijke-brieven.html`](examples/begrijpelijke-brieven.html) gebruikt elke
indeling één keer, met een `grouped-bar`; [`examples/sneller-beslissen.html`](examples/sneller-beslissen.html)
is een kort deck met zes andere grafieksoorten. De eenvoudigste soorten, zoals `bar`, `line` en
`pie`, staan in geen voorbeeld; de skill geeft van elke soort de vorm.

## Installeren

```bash
npm install --save-dev @lintje/slides
npx playwright install chromium   # eenmalig, voor de controle en de pdf
```

Het pakket brengt zijn eigen versie van Lintje en Playwright mee. Start de opdrachten in de map van
je project, waar `node_modules/` staat. Heeft je project een eigen Playwright van een andere
versie, dan installeert `npx playwright` de Chromium van die andere; start de controle dan één keer,
en hij noemt de regel die de goede installeert.

## Een presentatie maken

Kopieer het voorbeeld, `node_modules/@lintje/slides/examples/begrijpelijke-brieven.html`, naar
je project, houd de dia's die je nodig hebt en vervang hun inhoud. De foto's van het voorbeeld
komen niet mee: ze staan naast het voorbeeld in het pakket, en de controle meldt elke foto die niet
laadt tot je er een eigen foto voor in de plaats zet. Twee regels in de `<head>` laden het pakket:

```html
<link rel="stylesheet" href="/node_modules/@lintje/slides/src/slides.css" />
<script type="module" src="/node_modules/@lintje/slides/src/slides.js"></script>
```

Een dia ziet er zo uit:

```html
<section class="slide" data-layout="band-list" data-chapter="1 Waarom">
  <h1>Een brief die niet begrepen wordt, kost twee keer</h1>
  <p data-field="intro">Elke vraag die binnenkomt, is werk dat de brief had kunnen voorkomen.</p>
  <div data-field="points">
    <ul>
      <li>Wie de brief niet snapt, belt, mailt of komt langs.</li>
      <li>Op taalniveau B1 lezen de meeste mensen een brief in één keer.</li>
    </ul>
  </div>
</section>
```

De voet, het embleem, de nummers en de opsommingstekens zet `slides.js` erbij. Het voorbeeld zet
`data-style-version="new"` op `<html>`: dat is de nieuwe Rijkshuisstijl. Zonder tekent Lintje de
eerdere huisstijl, die tot Lintje 1.0.0 de standaard is.

## Met een AI-assistent

Het pakket brengt een skill mee, `skills/lintje-slides/`: de werkwijze van verhaallijn tot pdf,
welke indeling bij welke boodschap past, goed gebruik van tekst, cijfers, grafieken en foto's, en
de velden van elke indeling. Kopieer de map naar de skills-map van je assistent; bij Claude Code
is dat `.claude/skills/` van je project:

```bash
mkdir -p .claude/skills && cp -R node_modules/@lintje/slides/skills/lintje-slides .claude/skills/
```

Vraag daarna gewoon om een presentatie. Een assistent zonder skills wijs je de weg met een regel
in je eigen `AGENTS.md`: "Volg voor een presentatie
`node_modules/@lintje/slides/skills/lintje-slides/SKILL.md`."

## Bekijken, controleren en exporteren

```bash
npx lintje-slides serve                             # een server op poort 5190, met een link per deck
npx lintje-slides check decks/brieven.html          # meldt wat niet past
npx lintje-slides check decks/brieven.html --images # en zet een png per dia in out/brieven/
npx lintje-slides check decks/brieven.html --sheet  # en alle dia's klein in één png, out/brieven-overzicht.png
npx lintje-slides pdf decks/brieven.html            # out/brieven.pdf
npx lintje-slides pdf decks/brieven.html --dark     # out/brieven-dark.pdf
npx lintje-slides bundle decks/brieven.html         # out/brieven.html, één los bestand
```

Een deck mag je ook bij zijn naam noemen, zonder map en zonder `.html`: `npx lintje-slides check
brieven`. `PORT=5200 npx lintje-slides serve` start de server op een andere poort.

Dubbelklik een deck niet: via `file://` laadt de browser de scripts niet. Wil je een deck
mailen of op een USB-stick zetten, maak dan een bundel: `out/<deck>.html` heeft de opmaak, de
scripts, Lintje, RijksSans, de iconen en de foto's in zich, opent met een dubbelklik zonder
server of internet, en doet alles wat het deck via de server doet, de sprekersweergave ook. Van
Lintje gaat alleen mee wat het deck tekent, de grafiek alleen als er een is; de rest van de
grootte zijn vooral de foto's. Een foto van het web gaat er ook in; van een foto gaat alleen de
`src` mee, niet `srcset`. De emblemen van alle zes thema's gaan mee, dus `?theme=` werkt ook in
de bundel. Een favicon gaat erin; een andere `<link>` dan een stylesheet (preconnect, canonical)
valt weg. Staat er nog iets buiten de bundel, of ontbreekt een bestand, dan meldt de opdracht dat
en schrijft hij geen bundel. Daarna opent hij de bundel zelf, van de schijf en zonder netwerk:
laadt die dan nog iets, of geeft hij een fout of een melding, dan noemt hij wat misgaat en blijft
er geen bundel staan.

Zonder pad nemen de opdrachten elk deck in de map en eronder: elk `.html`-bestand met een
`<section>` met de class `slide`, buiten `node_modules/` en `out/`. Hebben twee decks in het
project dezelfde naam, dan krijgt hun bestand in `out/` de map erbij (`out/a-brieven.pdf`), ook als
je er één draait; met alleen de naam kiest de opdracht er dan geen, geef het pad. Een deck dat niet
binnen 30 seconden laadt, bijvoorbeeld door een foto op een host die niet antwoordt, is een fout;
de opdracht noemt wat nog openstond en gaat door met het volgende deck.

Een andere server die de map van het project serveert, werkt ook; `lintje-slides serve` levert
altijd de versie van Lintje die bij het pakket hoort. Hij luistert alleen op 127.0.0.1, antwoordt
alleen aan `127.0.0.1` en `localhost`, en serveert geen puntbestanden (`.git`, `.env`) en geen
symlink die de map uit wijst.

De pdf heeft een pagina per dia, de titel van het deck, een structuur met de taal van het deck en
een bladwijzer per dia. Dat maakt hem doorzoekbaar en leesbaar voor een screenreader, maar het is
geen PDF/UA en niet met PAC of veraPDF gecontroleerd. RijksSans staat erin als gewoon lettertype,
in de gewichten die de dia's gebruiken, zodat zoeken en kopiëren ook in Voorvertoning en Safari
hele woorden geven; alleen de labels in een grafiek met een rand om de letters tekent Chromium als
vorm.

De controle meldt wat niet bij de indeling past (de vorm van de dia, de velden, de woorden en het
aantal punten), wat een foto, grafiek of tabel mist, opmaak in de inhoud, en tekst die niet in zijn
vak past. Elke melding staat met wat je eraan doet in de tabel
[Meldingen](skills/lintje-slides/SKILL.md#meldingen) van de skill. Een deck met
meldingen krijgt geen pdf en geen bundel, maar wel zijn beelden en zijn overzicht: die zijn om
naar te kijken. Het overzicht is dat van het deck (toets O), als één png met elke dia genummerd en
scherp genoeg om de titels te lezen: de volgorde en de afwisseling van de ondergronden in één
blik. Met `--dark` heten ze `out/<deck>-dark/` en `out/<deck>-dark-overzicht.png`.

In de browser zet `?mode=dark` het deck donker, `?theme=defensie` probeert een ander thema dan het
deck zelf noemt (`data-theme`; een thema dat niet bestaat, laat dat van het deck staan), `?controls=right` zet de balk met knoppen op een andere plek dan het
deck noemt (`data-controls`), en `?check` toont de meldingen van de controle op de dia's. In de console geeft
`slidesCheck()` dezelfde meldingen als een lijst.

Het embleem op de eerste en de laatste dia is dat van het thema, met de naam van het thema ernaast.
Een andere naam, zoals die van een dienst of directie, zet je met `data-organisation` op `<body>`;
het embleem blijft dat van het thema. `data-emblem` op `<body>` mag alleen het embleem van het
thema noemen (`embleem-rijksoverheid`): een ander meldt de controle.

## Presenteren

Onderaan in het midden staat een balk met knoppen voor de vorige dia, de volgende dia, licht of
donker, het overzicht van alle dia's, de sprekersweergave, volledig scherm en de sneltoetsen. Is
het scherm hoger dan de dia, dan staat de balk in de marge eronder; anders in de band van de voet,
waar het midden vrij is. Wil je de balk ergens anders, dan zet je `data-controls="top"`, `"left"`
of `"right"` op `<body>`, of voor één keer `?controls=left` achter de URL; links en rechts staan de
knoppen onder elkaar. Is er aan die kant geen marge, dan staat de balk toch onderaan in de band
van de voet, want ergens anders zou hij de dia bedekken; in die band wordt hij met de dia kleiner.
De balk komt in beeld als je de muis beweegt of op het scherm tikt, en verdwijnt langzaam als de
muis even stilstaat (niet als hij op de balk rust), als je bladert met de toetsen of een clicker,
en kort nadat het deck opent. In de pdf staat hij nooit. In het overzicht staan alle dia's klein naast elkaar, met hun
nummer; de dia waar je bent heeft een rand en een gevuld nummer: klik er een aan, of kies met de
pijltoetsen en Enter. Met het toetsenbord gaat het zo:

| toets | wat er gebeurt |
|---|---|
| → ↓ spatie PageDown | volgende dia |
| ← ↑ shift+spatie PageUp | vorige dia |
| Home / End | eerste / laatste dia |
| F | volledig scherm aan of uit |
| O | overzicht van alle dia's; Escape of O sluit het |
| D | licht of donker; de keuze komt in de URL (`?mode=dark`) |
| S | de sprekersweergave, in een tweede venster |
| ? | de sneltoetsen, in een venster; ook onder de knop met het vraagteken |

Een letter werkt ook met Shift of Caps Lock, en in het overzicht. De toetsen van één teken (F, O, D,
S en ?) zet je uit in het venster Sneltoetsen, met de schakelaar "Sneltoetsen van één teken", voor
wie met spraak bedient of per ongeluk een toets raakt (WCAG 2.1.4). De keuze is die van Lintje en
geldt in die browser ook voor andere pagina's met Lintje. Bladeren met de pijltjes, spatie, PageUp,
PageDown, Home en End, Escape en de knoppen werken altijd. Een toets in een veld of op een knop
blijft daar: Enter of spatie op een knop drukt die knop.

Gaat het deck één dia vooruit, met een toets, een clicker, de knop of vanuit de sprekersweergave,
dan bouwt de nieuwe dia zich op: blokken openen en tekst komt omhoog. Eén terug, Home of End, een
link, een keuze in het overzicht en het openen van het deck tonen de dia meteen helemaal. Met
minder beweging aan in het systeem staat elke dia meteen.

Het nummer van de dia staat in de URL (`#3`). Herlaad je de pagina of deel je de link, dan kom je
op dezelfde dia uit. Ga je met Terug in de browser naar een dia van vóór je laatste D, dan blijft
het scherm zoals het is en past de URL zich aan.

Een foto met `loading="lazy"` laadt het deck toch meteen: het toont pas als alle foto's er zijn.
Met Ctrl+P druk je elke dia op een eigen pagina af, met zijn achtergronden, ook als het overzicht open
staat. In een contrastthema van Windows tekent het deck de randen, opsommingstekens en lijnen die
anders een kleur of schaduw zijn in de kleuren van het systeem.

De dia is een vaste maat die in het venster past, zodat hij op elk scherm hetzelfde staat. Zoomen
in de browser (Ctrl en +) maakt daarom de dia niet groter, alleen de balk, het venster Sneltoetsen
en het overzicht. Wil je de tekst van dichterbij lezen, zoom dan in met twee vingers op een
touchpad of scherm, open de pdf, of bekijk de dia's in het overzicht (O), dat met de browser
meegroeit.

### Sprekersweergave

Een dia kan notities hebben, in een `<aside data-notes>` in de dia. De zaal ziet ze nooit: niet
op de dia, in het overzicht of in de pdf. S of de knop Sprekersweergave opent de
sprekersweergave in een tweede venster (`?presenter`). Bovenaan staan de naam van het deck, de dia
waar je bent, de duur als groot cijfer met de link Reset erboven, de tijd, en knoppen voor Vorige,
Volgende en Sluiten. Daaronder staat links de dia die de zaal ziet met de volgende dia klein
eronder, en rechts de notities. Het overzicht (O) werkt er ook. De twee vensters lopen gelijk, ook
licht of donker, wat je ook gebruikt om te bladeren; alleen vensters van hetzelfde adres praten
met elkaar. In een smal of ingezoomd venster staan de delen onder elkaar en schuift de weergave.
Zet de sprekersweergave op
je eigen scherm, sleep het zaalvenster naar de beamer en druk daar op F.

## Hoe het werkt

- `src/layouts.js` noemt de indelingen en hun velden. De controle en de catalogus van de skill
  lezen hem.
- `src/slides.css` tekent de indelingen. Elke indeling is een grid over de dia van 1280 × 720:
  een langere titel duwt wat eronder staat omlaag. De kleuren zijn tokens van Lintje, dus het
  thema en de donkere modus komen uit Lintje.
- `src/slides.js` schaalt de dia naar het scherm, bladert, zet de voet en het embleem en
  controleert elke dia.
- `lintje-slides` (`bin/` en `cli/`) serveert het project, en opent elk deck in Chromium voor de
  controle en de pdf.

## Wat afwijkt van Lintje

`src/slides.css` noemt alleen tokens van Lintje voor kleur, ruimte tussen tekst en de hoeken. De
controle van Lintje (`node node_modules/lintje/dist-elements/skills/lintje/check.mjs
node_modules/lintje/dist-elements/tokens.json src/slides.css`) meldt toch vierentwintig plekken. Die
staan er met reden:

- **Plaatsen op de dia**: de voet op 684 px, de meldingen van de controle 52 px boven de onderkant, de witte rand van 24 en 48 px, de marge van 72 px,
  het resultaat naast de stappen vanaf 845 px, de kolommen van de planning. Een dia is een vaste maat van
  1280 × 720 en geen pagina; deze maten komen uit het ontwerpcanvas.
- **Uitlijning**: het grote aanhalingsteken, het grote nummer van een tussenpagina en het
  kerncijfer staan waar het ontwerpcanvas ze zet, de pay-off op de onderrand van de dia.
- **`--slide-scale`** is de schaal waarmee `slides.js` de dia op het scherm past, en
  **`--slides-nav-block`**, **`--slides-nav-inline`** en **`--slides-nav-scale`** de plek en de
  grootte die het de balk met knoppen geeft: in de marge, of kleiner in de band van de voet.
- **Het overzicht**: `slides.js` zet het aantal kolommen en de verkleining
  (`--slide-overview-columns`, `--slide-overview-zoom`), en marges van 1280 en 720 px maal die
  verkleining trekken de kleine dia's tegen elkaar. De focusring van een tegel is die van Lintje,
  gedeeld door die verkleining, zodat hij op het scherm even dik is.
- **Letters in punten**: een dia heeft een eigen schaal (titel 32 pt, tekst 18 pt), want hij wordt
  van een afstand gelezen. Lintje's tekststappen zijn voor een scherm op armlengte.
- **Drie gemengde kleuren**, met `color-mix` uit tokens van Lintje: de lijnen op blauw (wit op de
  helft), de grote cijfers van de samenvatting (wit, voor 60 procent op blauw) en het grote
  aanhalingsteken (de kleur van de titel, voor een kwart). Lintje heeft geen token voor een
  zachtere tint op blauw; de controle meldt ze niet.

De foto's in het voorbeeld zijn vrij te gebruiken (CC0, van Wikimedia Commons); de bronnen staan
in [`examples/photos/SOURCES.md`](examples/photos/SOURCES.md). Zet er voor echt gebruik foto's
uit de beeldbank van je organisatie in. De cijfers in het voorbeeld zijn fictief.

## Lintje, Slides en Zensical

Op Lintje bouwen twee pakketten voort. Alle drie tekenen ze dezelfde huisstijl, in dezelfde
thema's, in licht en donker:

| Pakket | Wat het is | Bekijken |
|---|---|---|
| [Lintje](https://github.com/h11t-labs/lintje) | De Rijkshuisstijl als web components, voor applicaties en websites. | [voorbeelden en stijlgids](https://h11t-labs.github.io/lintje/) |
| [Lintje Slides](https://github.com/h11t-labs/lintje-slides) | Presentaties in HTML, te tonen in de browser en te exporteren als pdf. | [voorbeelddeck](https://h11t-labs.github.io/lintje-slides/) |
| [Lintje voor Zensical](https://github.com/h11t-labs/lintje-zensical) | Een thema voor [Zensical](https://zensical.org/): documentatie in Markdown, als site in de Rijkshuisstijl. | [documentatie](https://h11t-labs.github.io/lintje-zensical/) |

## Meewerken

Hoe je aan het pakket werkt en hoe een release gaat, staat in
[`CONTRIBUTING.md`](CONTRIBUTING.md). Wat er per versie veranderde, staat in
[`CHANGELOG.md`](CHANGELOG.md).

## Licentie

Copyright (c) 2026 h11t-labs, onder [EUPL-1.2](LICENSE). De Rijkshuisstijl en de emblemen vallen
er niet onder, en de voorbeeldfoto's zijn CC0: zie [`NOTICE.md`](NOTICE.md).
