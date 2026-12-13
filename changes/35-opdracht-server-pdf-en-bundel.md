### Opgelost

- `serve` stopt niet meer bij een kapotte %-code of een foto met een % in de naam, en geeft een nette melding bij een bezette of ongeldige poort. (#35)
- Een decknaam die meer decks hebben, of een pad dat niet bestaat, kiest geen ander deck meer; decks met dezelfde naam overschrijven elkaars uitvoer niet. (#35)
- Een foto op een host die niet antwoordt, stopt alleen dat deck, met een melding. (#35)
- De bundel neemt alles van een deck mee: zonder `</body>` of `<head>`, een `src` zonder aanhalingstekens, `@import` en `url()` in een eigen `<style>`, een `rel="icon"` en de emblemen van elk thema. (#35)

### Gewijzigd

- `serve` serveert alleen het project: geen andere Host, geen puntbestanden, geen symlinks naar buiten. (#35)
- De pdf is getagd, met taal en een bladwijzer per dia, en heeft de titel van het deck. (#35)
- `bundle` opent de bundel zelf zonder netwerk en schrijft hem niet als er iets ontbreekt. (#35)
- Een deck is elke `<section>` met de class `slide`, hoe ook geschreven; `serve` start ook zonder deck, en `--help` werkt na elke opdracht. (#35)
