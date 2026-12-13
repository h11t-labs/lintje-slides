### Gewijzigd

- **Brekend:** de woordgrenzen van een aantal indelingen zijn lager, naar wat echt past (tussenpagina's, afsluitingen, half-indelingen, fotostrook, agenda, kerncijfers en pijlers). Een bestaand deck kan daardoor nieuwe meldingen krijgen en dus geen pdf. (#39)
- Elke fout geeft één melding die zegt wat er staat; een titel heet alleen de oorzaak als een korte titel het oplost. (#39)

### Toegevoegd

- De controle meldt opmaak op de dia zelf, losse tekst in een `<section>`, een ongeldige `data-focus`, kopcellen zonder `scope`, een tabel zonder rij, een label, bijschrift of voet op twee regels, een onbekend thema, grafieken met tekst als getal, een kleurcode of zonder description, en een deck zonder dia's. (#39)

### Opgelost

- Het grote nummer van een tussenpagina geeft geen valse melding meer; `slidesCheck()` in de console meet pas na de opkomst; de uitvoer zegt "1 dia". (#39)
