# Kennisgeving

Copyright (c) 2026 h11t-labs

Lintje slides valt onder de [European Union Public Licence v. 1.2](LICENSE) (EUPL-1.2); de
[Nederlandse tekst](https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12)
is even geldig.

## Niet onder de licentie

De licentie dekt de code, de indelingen, de skill en de documentatie van Lintje slides. Ze dekt
niet:

| Wat | Waar | Van wie |
|---|---|---|
| De Rijkshuisstijl zelf: de kleuren, de emblemen en de identiteit | de thema's en het ontwerp van de dia's; het embleem komt uit Lintje (`lintje/dist-icons/embleem-*`) | de Rijksoverheid, en de organisatie wier embleem het is |
| De voorbeeldfoto's | `examples/photos/*.jpg`, met hun bronnen in [`SOURCES.md`](examples/photos/SOURCES.md) | Hermann Luyken, via Wikimedia Commons, onder CC0-1.0 |

## Werk van derden

Lintje slides bevat RijksSans in vijf vaste gewichten voor de pdf, laadt de twee pakketten
eronder, en `lintje-slides bundle` neemt Lintje met zijn lettertype en iconen op in de bundel van
een deck.

| Wat | Licentie |
|---|---|
| RijksSans in `cli/fonts/` — vaste gewichten, gemaakt uit het variabele lettertype dat Lintje meelevert | CC0-1.0 volgens [RVO assets](https://www.npmjs.com/package/@nl-rvo/assets), waar Lintje het vandaan heeft |
| [Lintje](https://www.npmjs.com/package/lintje) — de elementen, de tokens, het lettertype en de iconen | EUPL-1.2, Copyright (c) 2026 h11t-labs; zie zijn `NOTICE.md` voor wat het zelf van derden bevat, zoals RijksSans en de iconen uit [RVO assets](https://www.npmjs.com/package/@nl-rvo/assets) (CC0-1.0) |
| [Playwright](https://playwright.dev) — de browser van `check`, `pdf` en `bundle` | Apache-2.0, Copyright (c) Microsoft Corporation |
