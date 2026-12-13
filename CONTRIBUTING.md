# Meewerken aan @lintje/slides

Lees eerst [`README.md`](README.md) en de skill
[`skills/lintje-slides/SKILL.md`](skills/lintje-slides/SKILL.md): de handleiding die bij het
pakket hoort, voor wie een presentatie maakt.

## De regels

- **Wat generiek is, hoort in Lintje.** Een kleur, een maat of een element dat ook een pagina zou
  gebruiken, wordt een issue bij [Lintje](https://github.com/h11t-labs/lintje), geen regel in
  `src/slides.css`. Wat hier blijft: de dia van 1280 × 720, de drieëndertig indelingen, de voet, het embleem, de
  controle, de pdf en de handleiding.
- **Alleen tokens van Lintje** voor kleur, ruimte en hoeken. Wat daarvan afwijkt, staat met reden
  in de README onder "Wat afwijkt van Lintje".
- **Code in het Engels**: namen, commentaar, bestanden, attributen, indelingen, velden en
  URL-parameters. Wat iemand op een dia of in een melding leest, en elk `.md`-bestand, is
  Nederlands. Ook commitberichten, pull requests en issues zijn Nederlands.
- **Een nieuwe indeling** komt in `src/layouts.js` en `src/slides.css`, en één keer gevuld in
  `examples/begrijpelijke-brieven.html`. `npm run catalog` zet hem in de catalogus van
  de skill, en de skill zegt wanneer je hem kiest.
- **CSS volgt BEM voor de eigen blokken van slides**: `slide`, `slides-nav`, `slides-presenter`,
  met `__element`; een toestand is een `is-*`-klasse (`.slide.is-current`, `.is-error` op een
  veld met een melding) en de plek van de balk het attribuut `data-side` op `.slides-nav`. De drie
  standen van de pagina, `slides-overview`, `slides-speaking` en `slides-pdf`, staan als klasse op
  `<html>`: ze veranderen de hele pagina, ook `<html>` en `<body>` zelf (hoogte, scrollen, de
  kolommen van het overzicht), en `cli/pdf.mjs` en `cli/sheet.mjs` zetten of lezen ze van buiten.
  Ze zijn intern, geen contract.
- **De markup is het contract.** Een indeling, een veld, een attribuut of een URL-parameter
  hernoemen of weghalen is een brekende wijziging.

## Controleren

```bash
npm install
npx playwright install chromium
npm run dev                          # de server op poort 5190
npm run check                        # elk deck in de repo, in licht
npm run check -- --dark --images     # in donker, met een png per dia in out/
npm test                             # de tests in test/
npm run test:webkit                  # het deck en de bundel ook in WebKit (npx playwright install webkit)
npm run catalog                      # de catalogus van de skill uit src/layouts.js
```

Een wijziging aan de opmaak bekijk je in licht **en** donker, en in het overzicht (toets O). De
workflow in CI (`.github/workflows/check.yml`) draait de controle in licht en donker en de tests op
Node 22, 24 en 26, op Node 24 ook in WebKit, en kijkt of de catalogus bij `src/layouts.js` past en
of het pakket de goede bestanden bevat. De taak `check` wacht op alle versies: één naam voor het
resultaat, ook voor een regel op `main` die een geslaagde check eist.

Het voorbeelddeck staat online op <https://h11t-labs.github.io/lintje-slides/>: als een release
(een tag `v0.4.0`) geslaagd is, maakt `.github/workflows/pages.yml` er een bundel van en zet die op
GitHub Pages. Faalt de release, dan blijft het vorige deck staan.

## Tests

`npm run check` bewaakt het goede pad: het voorbeelddeck heeft geen meldingen. De tests in `test/`
bewaken de rest, met de testrunner van Node en de Chromium van Playwright; `npm run test:webkit`
draait het deck en de bundel ook in WebKit, de engine van Safari:

- `check.test.mjs`: per regel van de controle een dia die hem breekt, met precies de meldingen die
  hij geeft. Een nieuwe regel of een andere melding krijgt hier zijn rij.
- `deck.test.mjs`: wat het deck om een dia bouwt, de toetsen en knoppen, het overzicht en de
  sprekersweergave.
- `cli.test.mjs`: de opdracht in een eigen project, zoals iemand die het pakket installeert hem
  draait: welke decks hij vindt, en wat `check`, `pdf` en `bundle` schrijven en wanneer ze weigeren.
- `bundle.test.mjs`: de bundel van het voorbeelddeck zonder server en zonder netwerk, met de
  sprekersweergave die over `file://` gelijk blijft met het deck.
- `release.test.mjs` en `layouts.test.mjs`: de scripts van een release, en wat elke indeling naast
  `src/layouts.js` heeft.

Een deck in een test is een string (`deck()` en `slide()` in `test/helpers.mjs`), nooit een
`.html`-bestand in de repo: `npm run check` neemt elk deck dat het vindt. Wat een engine niet kan
nabootsen (forced colors in WebKit), slaat de test daar over met de reden erbij. Een melding vergelijk je
als hele lijst, zodat ook een tweede melding voor dezelfde oorzaak opvalt. Een fout die je vindt
maar niet meteen oplost, leg je vast als test met `todo`: hij draait mee en houdt CI niet tegen.

## Uitbrengen

Een release is een tag. Elke pull request schrijft tijdens het werk zijn changelogregel in een
eigen bestand, `changes/<nummer>-<titel>.md`: het nummer en de titel van de pull request, de
titel in kleine letters met streepjes (`changes/12-indeling-met-tijdlijn.md`). Erin staat wat ook
in [`CHANGELOG.md`](CHANGELOG.md) zou staan, een kop en de regel eronder, met het nummer erachter
en een brekende wijziging met **Brekend:** ervoor:

```md
### Toegevoegd

- Een indeling met een tijdlijn. (#12)
```

De kop is een van de zes van Keep a Changelog; meer koppen in één bestand mag. Uitbrengen is dan:

```bash
npm run release 0.2.0            # changes/ en [Unreleased] worden [0.2.0] - datum, package.json neemt de versie, één commit
```

Het script weigert een versie die niet hoger is dan die in `package.json`, en gaat er iets mis,
dan zet het de werkmap terug. Die commit gaat als pull request naar `main`. Staat hij daar, dan is
de tag op die commit de release, ook als er na hem al iets anders gemerged is:

```bash
git fetch origin && git tag v0.2.0 "$(git log origin/main -1 --format=%H -E --grep='^Release 0\.2\.0( |$)')" && git push origin v0.2.0
```

De workflow (`.github/workflows/release.yml`) weigert een tag die niet gelijk is aan de versie in
`package.json`, geen sectie in de changelog heeft of niet op de releasecommit staat (er staat dan
nog iets in `changes/`), draait dezelfde stappen als `check.yml`, zet `@lintje/slides` klaar op npm,
maakt de GitHub-release met de tarball en die sectie als tekst en zet het voorbeelddeck online.
Klaarzetten en de GitHub-release zijn aparte jobs: faalt de release, dan herhaalt *Re-run failed
jobs* alleen die, want een klaargezette versie kan niet nog eens klaargezet worden. De versie op
npm wordt pas zichtbaar als een maintainer hem goedkeurt met tweestapsverificatie, op npmjs.com
onder *Staged Packages* of met `npm stage approve <id>`.

Klaarzetten gebruikt de secret `NPM_TOKEN`, een granular token met alleen het recht om klaar te
zetten, voor de scope `@lintje`. Zonder langlevend token kan het ook: zet op npm een
vertrouwensrelatie op deze workflow (`npm trust github @lintje/slides --file release.yml
--repository h11t-labs/lintje-slides --allow-stage-publish`), haal daarna de regel
`NODE_AUTH_TOKEN` uit `release.yml` en de secret weg, en trek het token in. De relatie hoort bij de
bestandsnaam `release.yml`. Een versie is [Semantic Versioning](https://semver.org/lang/nl/):
vóór 1.0 verhoogt een brekende wijziging het tweede getal.
