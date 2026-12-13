### Gewijzigd

- De releaseworkflow geeft elke job alleen de rechten die hij nodig heeft, zet het pakket in een eigen job klaar op npm en zet het voorbeelddeck pas online na een geslaagde release. (#34)
- `npm run release` weigert een versie die niet hoger is, zet de werkmap terug bij een fout en laat de releasecommit zelf taggen. (#34)

### Toegevoegd

- `NOTICE.md`: de copyrightregel en wat buiten de licentie valt. (#34)
- Dependabot stelt elke week een update voor van Lintje, Playwright en de acties. (#34)
