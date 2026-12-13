// The 33 layouts of a deck: what each one is for and which fields it takes. slides.js reads it to
// check a slide, scripts/catalog.mjs to write the handbook's table. The look lives in slides.css.
//
// A field is `[data-field]` inside the slide; the title is always the slide's `<h1>`.
// kind: 'text' (p, ul, ol, h3, strong; a list needs `items`), 'photo' (one img with alt),
// 'photos' (`count` figures, each an img with alt and an optional figcaption), 'chart'
// (a lintje-chart), 'table' (a table with a caption), 'label' (a few words on one line). `glyph`
// is a big figure whose row gives way to the text below it: the check looks at its ink, not its box.

/** @typedef {{ kind: string, required?: boolean, items?: [number, number], count?: number, words?: number, parts?: string, glyph?: boolean }} Field */
/** @typedef {{ use: string, footer?: boolean, logo?: boolean, titleWords?: number, fields: Record<string, Field> }} Layout */

const photo = { kind: 'photo', required: true }
const payoff = { kind: 'label', words: 12, parts: 'de pay-off van de organisatie' }
const contact = { kind: 'text', required: true, words: 16, parts: 'naam en e-mailadres, elk een <p>' }
const cards = (n, parts = 'elk een <li> met <h3> en <p>') => ({ kind: 'text', required: true, items: [n, n], words: 60, parts })

/** @type {Record<string, Layout>} */
export const LAYOUTS = {
  'photo-title': {
    footer: false, logo: true, titleWords: 4,
    use: 'De eerste dia: de titel in het blauwe blok op een foto.',
    fields: {
      photo: photo,
      subtitle: { kind: 'text', required: true, words: 14 },
      speaker: { kind: 'text', words: 16, parts: 'spreker en datum, elk een <p>' },
      payoff,
    },
  },
  'blue-title': {
    footer: false, logo: true, titleWords: 4,
    use: 'De eerste dia zonder foto: de titel op het blauwe vlak.',
    fields: {
      subtitle: { kind: 'text', required: true, words: 14 },
      speaker: { kind: 'text', words: 16, parts: 'spreker en datum, elk een <p>' },
      payoff,
    },
  },
  'photo-closing-block': {
    footer: false, logo: true, titleWords: 8,
    use: 'De laatste dia, als spiegel van de titeldia.',
    fields: { photo: photo, text: { kind: 'text', required: true, words: 20 }, contact, payoff },
  },
  'photo-closing-panel': {
    footer: false, logo: true, titleWords: 6,
    use: 'De laatste dia, rustiger: een wit paneel op de foto.',
    fields: { photo: photo, text: { kind: 'text', required: true, words: 20 }, contact, payoff },
  },
  'blue-closing': {
    footer: false, logo: true, titleWords: 6,
    use: 'De laatste dia zonder foto, als spiegel van `blue-title`.',
    fields: { text: { kind: 'text', required: true, words: 20 }, contact, payoff },
  },
  'blue-closing-photo-strip': {
    footer: false, logo: true, titleWords: 2,
    use: 'De laatste dia met drie foto’s uit de presentatie.',
    fields: {
      contact, text: { kind: 'text', required: true, words: 9 },
      photos: { kind: 'photos', required: true, count: 3 }, payoff,
    },
  },
  'photo-divider': {
    titleWords: 5,
    use: 'Het begin van een hoofdstuk, met een foto.',
    fields: {
      photo: photo, number: { kind: 'label', required: true, words: 1 }, label: { kind: 'label', words: 2 },
      text: { kind: 'text', words: 24 },
    },
  },
  'photo-panel': {
    use: 'Eén boodschap op een foto die het verhaal draagt.',
    fields: { photo: photo, text: { kind: 'text', words: 24 } },
  },
  'photo-quote': {
    use: 'Een citaat op een foto. De titel is onzichtbaar en telt voor het overzicht en de schermlezer.',
    fields: { photo: photo, quote: { kind: 'text', required: true, words: 40 }, source: { kind: 'label', required: true, words: 6 } },
  },
  'photo-statement': {
    use: 'Een stelling op een foto, om de zaal te laten reageren.',
    fields: { photo: photo, label: { kind: 'label', words: 2 } },
  },
  'photo-wall': {
    use: 'Vier foto’s die samen een plek of een werkveld laten zien.',
    fields: { photos: { kind: 'photos', required: true, count: 4 } },
  },
  'plain-agenda': {
    titleWords: 12,
    use: 'De agenda: drie tot vijf onderdelen, met wat de zaal na afloop weet.',
    fields: {
      topics: { kind: 'text', required: true, items: [3, 5], words: 60, parts: '<ol>, elk onderdeel een <li> met <h3> en <p>' },
      aside: { kind: 'text', words: 16, parts: '<h3> en <p>' },
    },
  },
  'plain-divider': {
    titleWords: 8,
    use: 'Het begin van een hoofdstuk, zonder foto: een groot nummer.',
    fields: { number: { kind: 'label', required: true, words: 1, glyph: true }, label: { kind: 'label', words: 3 }, text: { kind: 'text', words: 24 } },
  },
  'plain-three-cards': {
    use: 'Drie gelijkwaardige punten, elk met een kop en een zin.',
    fields: { cards: cards(3, '<ul>, elk een <li> met <h3> en <p>') },
  },
  'plain-key-card': {
    use: 'Een opsomming met de kern in één zin ernaast.',
    fields: {
      points: { kind: 'text', required: true, items: [3, 5], words: 60, parts: '<ul> met <li>' },
      key: { kind: 'text', required: true, words: 20, parts: '<h3> en <p>' },
    },
  },
  'plain-quote-portrait': {
    titleWords: 30,
    use: 'Een citaat als titel, met het portret en de naam van wie het zei.',
    fields: { portrait: { kind: 'photo' }, source: { kind: 'text', required: true, words: 16, parts: '<h3> met de naam en <p> met functie of datum' } },
  },
  'plain-three-figures': {
    titleWords: 12,
    use: 'Drie getallen die samen het verhaal vertellen.',
    fields: { figures: cards(3, '<ul>, elk een <li> met <strong> (het getal), <h3> en <p>') },
  },
  'plain-two-columns': {
    use: 'Twee keuzes of kanten naast elkaar; de rechter, blauwe kolom is het voorstel.',
    fields: {
      left: { kind: 'text', required: true, words: 50, parts: '<h3>, <p> en een <ul>' },
      right: { kind: 'text', required: true, words: 50, parts: '<h3>, <p> en een <ul>; <mark> voor een label in de kop' },
    },
  },
  'plain-before-after': {
    use: 'Hoe iets was en hoe het nu is.',
    fields: {
      before: { kind: 'text', required: true, words: 60, parts: '<h3> (het label) en <p>' },
      after: { kind: 'text', required: true, words: 60, parts: '<h3> (het label), <h4> en <p>' },
    },
  },
  'plain-schedule': {
    use: 'Vier momenten op een tijdlijn, met waar het eindigt.',
    fields: {
      intro: { kind: 'text', words: 24 },
      moments: { kind: 'text', required: true, items: [4, 4], words: 48, parts: '<ol>, elk een <li> met <strong> (het moment), <h3> en <p>' },
      end: { kind: 'label', words: 2 },
    },
  },
  'plain-three-pillars': {
    use: 'Eén kern met drie pijlers eronder. De titel is klein, de kern is de boodschap.',
    fields: { key: { kind: 'label', required: true, words: 6 }, pillars: { ...cards(3, '<ul>, elk een <li> met <h3> en <p>'), words: 45 } },
  },
  'plain-steps': {
    use: 'Drie of vier stappen achter elkaar, met wat ze opleveren.',
    fields: {
      steps: { kind: 'text', required: true, items: [3, 4], words: 60, parts: '<ol>, elk een <li> met <h3> en <p>' },
      result: { kind: 'text', words: 16, parts: '<h3> en <p>' },
    },
  },
  'band-list': {
    use: 'De kern in één zin, met de punten die hem dragen.',
    fields: {
      intro: { kind: 'text', required: true, words: 24 },
      points: { kind: 'text', required: true, items: [3, 5], words: 50, parts: '<ul> met <li>' },
    },
  },
  'band-chart': {
    use: 'Eén grafiek; de titel zegt wat hij laat zien.',
    fields: { chart: { kind: 'chart', required: true }, source: { kind: 'label', words: 16 } },
  },
  'band-table': {
    use: 'Een kleine tabel, tot zes rijen.',
    fields: { table: { kind: 'table', required: true, items: [1, 6] } },
  },
  'blue-divider': {
    titleWords: 8,
    use: 'Het begin van een hoofdstuk, zonder foto: een groot nummer op blauw.',
    fields: { number: { kind: 'label', required: true, words: 1, glyph: true }, label: { kind: 'label', words: 3 }, text: { kind: 'text', words: 24 } },
  },
  'blue-three-points': {
    use: 'Een stelling als titel, met drie punten die hem onderbouwen.',
    fields: { points: cards(3, '<ul>, elk een <li> met <h3> en <p>') },
  },
  'blue-statement': {
    use: 'Een stelling om over te stemmen of te praten.',
    fields: { label: { kind: 'label', words: 2 }, question: { kind: 'text', words: 16 } },
  },
  'blue-summary': {
    use: 'Wat de zaal onthoudt: drie zinnen, aan het eind.',
    fields: { points: { kind: 'text', required: true, items: [3, 3], words: 45, parts: '<ol> met <li>' } },
  },
  'half-photo-right': {
    titleWords: 10,
    use: 'Tekst met een foto ernaast, op het lichte vlak.',
    fields: { photo: photo, text: { kind: 'text', required: true, words: 60, parts: 'een <p> en een <ul>' } },
  },
  'half-photo-left': {
    titleWords: 10,
    use: 'Tekst met een foto ervoor, op de witte pagina.',
    fields: { photo: photo, text: { kind: 'text', required: true, words: 60, parts: 'een <p> en een <ul>' } },
  },
  'half-two-photos': {
    titleWords: 10,
    use: 'Tekst met twee foto’s, elk met een bijschrift.',
    fields: { photos: { kind: 'photos', required: true, count: 2 }, text: { kind: 'text', required: true, words: 60, parts: 'een <p> en een <ul>' } },
  },
  'half-key-figure': {
    titleWords: 10,
    use: 'Eén getal dat telt, met een foto.',
    fields: { photo: photo, figure: { kind: 'text', required: true, words: 30, parts: '<strong> (het getal), <h3> en <p>' } },
  },
}
