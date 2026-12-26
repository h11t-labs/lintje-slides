// The check on its wrong path: each slide here breaks one rule, and gives exactly the findings
// listed with it. All slides stand in one deck, so a finding also has to name the right slide.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, describe, it } from 'node:test'
import { PHOTO, deck, findings, slide, stage, words } from './helpers.mjs'

const long = (count) => Array.from({ length: count }, () => 'verantwoordelijkheid').join(' ')
const list = ({ intro = '<p data-field="intro">Een zin.</p>', points = ['Een', 'Twee', 'Drie'] } = {}) =>
  `${intro}<div data-field="points"><ul>${points.map((point) => `<li>${point}</li>`).join('\n')}</ul></div>`
const panel = (photo) => `${photo}<p data-field="text">Een zin.</p>`
const img = (attributes) => `<img data-field="photo" ${attributes} />`
const wall = (count) =>
  `<div data-field="photos">${`<figure><img src="${PHOTO}" alt="Een foto" /><figcaption>Een plek</figcaption></figure>`.repeat(count)}</div>`
const table = (rows, caption = '<caption>Een tabel</caption>') =>
  `<div data-field="table"><table>${caption}<tbody>${Array.from({ length: rows }, (_, row) => `<tr><th scope="row">Rij ${row + 1}</th><td>${row}</td></tr>`).join('')}</tbody></table></div>`
const chart = (spec) =>
  `<div data-field="chart"><lintje-chart><script type="application/json">${typeof spec === 'string' ? spec : JSON.stringify({ description: 'Een grafiek', chart: spec })}</script></lintje-chart></div>`
const cards = (texts) => `<div data-field="cards"><ul>${texts.map((text) => `<li><h3>Kop</h3> <p>${text}</p></li>`).join('\n')}</ul></div>`

const OFFICES = ['Noord', 'Oost', 'Zuid', 'West', 'Midden', 'Kust', 'Haven', 'Centrum']
const LONG_OFFICES = OFFICES.with(3, 'Gemeenschappelijk loket voor ondernemers en verenigingen')

// Per kind of chart in Lintje, a shape it cannot draw and the one finding it gives; a kind that does
// not read on a slide gives that instead.
const WRONG_CHARTS = {
  line: [{ labels: ['A'], series: [{ label: 'Een', values: ['1'] }] }, 'line heeft alleen getallen of null in "series[0].values"'],
  bar: [{ labels: ['A'], values: [{ value: 1 }] }, 'bar heeft alleen getallen of null in "values"'],
  'horizontal-bar': [{ rows: [{ label: 'A' }] }, 'horizontal-bar heeft een getal in "rows[0].value"'],
  'target-progress': [{ rows: [{ label: 'A', value: '84' }] }, 'target-progress heeft een getal in "rows[0].value"'],
  'grouped-bar': [{ labels: ['A'], series: [{ label: 'Een', values: 1 }] }, 'grouped-bar heeft een lijst in "series[0].values"'],
  'stacked-bar': [{ labels: 'A', series: [{ label: 'Een', values: [1] }] }, 'stacked-bar heeft een lijst in "labels"'],
  'stacked-area': [{ labels: ['A'], series: [{ label: 'Een', values: ['veel'] }] }, 'stacked-area heeft alleen getallen of null in "series[0].values"'],
  pie: [{ segments: [{ label: 'A', value: '40%' }] }, 'pie heeft een getal in "segments[0].value"'],
  scatter: [{ series: [{ label: 'Een', points: [{ label: 'A' }, { label: 'B', x: 1, y: null }] }] }, 'scatter heeft getallen in "series[0].points[0].x" en "series[0].points[0].y"'],
  heatmap: [{ columnLabels: ['A'], rowLabels: ['1', '2'], values: [[1], 2] }, 'heatmap heeft een lijst in "values[1]"'],
  histogram: [{ bins: [{ from: 0, to: 5 }, { from: 5, to: null, count: null }] }, 'histogram heeft een getal in "bins[0].count"'],
  dumbbell: [{ fromLabel: '2025', toLabel: '2026', rows: [{ label: 'A', from: 1 }] }, 'dumbbell heeft een getal in "rows[0].to"'],
  'dual-axis': [{}, `"dual-axis" past niet op een dia; neem twee dia's, of line als beide maten dezelfde eenheid hebben`],
  radar: [{}, '"radar" past niet op een dia; neem horizontal-bar of grouped-bar'],
  treemap: [{}, '"treemap" past niet op een dia; neem pie of horizontal-bar'],
  sankey: [{}, '"sankey" past niet op een dia; neem stacked-bar'],
}

/** @type {[what: string, slide: string, findings: string[]][]} */
const CASES = [
  ['a slide that follows its layout', slide('band-list', list()), []],
  ['no layout', '<section class="slide"><h1>Titel</h1></section>', ['de dia heeft geen data-layout']],
  ['a layout that does not exist', slide('band-lijst', list()), ['onbekende indeling "band-lijst"']],

  ['no title', `<section class="slide" data-layout="band-list">${list()}</section>`, ['de dia heeft één <h1> als titel, nu geen']],
  ['a title in another heading', `<section class="slide" data-layout="band-list"><h2>Titel</h2>${list()}</section>`, ['de titel is een <h1>, nu een <h2>']],
  ['two titles', slide('band-list', `<h1>Een</h1><h1>Twee</h1>${list()}`), ['de dia heeft één <h1> als titel, nu 2']],
  ['an empty title', slide('band-list', `<h1> </h1>${list()}`), ['de titel is leeg']],
  ['a title of the most words', slide('band-list', `<h1>${words(16)}</h1>${list()}`), []],
  ['a title past its words', slide('band-list', `<h1>${words(17)}</h1>${list()}`), ['de titel heeft hoogstens 16 woorden, nu 17']],
  ['a title past the words of its layout', slide('plain-quote-portrait', `<h1>${words(31)}</h1><div data-field="source"><h3>Naam</h3></div>`), ['de titel heeft hoogstens 30 woorden, nu 31']],

  ['a required field missing', slide('band-list', list({ intro: '' })), ['veld "intro" ontbreekt']],
  ['an optional field missing', slide('band-chart', '<div data-field="chart"><lintje-chart></lintje-chart></div>'), []],
  ['a field of another layout', slide('band-list', `${list()}<p data-field="source">Bron</p>`), ['"source" is geen veld van band-list; wel: intro, points']],
  // One mistake, one finding: a typo in a field's name, or a wrapper around the fields.
  ['a typo in the name of a field', slide('band-list', `<p data-field="intro">Een zin.</p><ul data-field="point"><li>Een</li><li>Twee</li><li>Drie</li></ul>`), ['"point" is geen veld van band-list; bedoel je "points"?']],
  ['a field of another layout, two letters from one that is missing', slide('plain-two-columns', '<div data-field="left"><p>Een zin.</p></div><div data-field="text"><p>Een zin.</p></div>'), ['"text" is geen veld van plain-two-columns; wel: left, right', 'veld "right" ontbreekt']],
  ['fields in a wrapper', slide('band-list', `<div>${list()}</div>`), ['veld "intro" en veld "points" staan niet direct in de dia: haal de <div> eromheen weg']],
  ['content outside a field', slide('band-list', `${list()}<p>Los</p>`), ['<p> zonder data-field: alles op een dia staat in een veld']],
  ['text outside an element', slide('band-list', `${list()}Losse tekst`), ['tekst zonder data-field: alles op een dia staat in een veld']],
  ['a field twice', slide('band-list', `${list()}<p data-field="intro">Nog een zin.</p>`), ['veld "intro" staat er twee keer']],
  ['notes, with anything in them', slide('band-list', `${list()}<aside data-notes><div class="x" style="color: red"><table></table></div></aside>`), []],

  ['a photo', slide('photo-panel', panel(img(`src="${PHOTO}" alt="Een foto"`))), []],
  ['a photo with a focus', slide('photo-panel', panel(img(`src="${PHOTO}" alt="Een foto" data-focus="30 40"`))), []],
  ['a photo that is no <img>', slide('photo-panel', panel('<div data-field="photo"></div>')), ['veld "photo" is een <img>, nu een <div>']],
  // A focus is the one styling of a photo, and the deck writes it itself.
  ['a photo with a focus and a style', slide('photo-panel', panel(img(`src="${PHOTO}" alt="Een foto" data-focus="30 40" style="filter: grayscale(1)"`))), ['<img style>: de opmaak komt uit de indeling']],
  ['a photo with a focus of one figure', slide('photo-panel', panel(img(`src="${PHOTO}" alt="Een foto" data-focus="30"`))), []],
  ['a photo with a focus that is no figure', slide('photo-panel', panel(img(`src="${PHOTO}" alt="Een foto" data-focus="links boven"`))), ['veld "photo": data-focus="links boven" is geen plek; schrijf één of twee getallen van 0 tot 100, zoals "60 30"']],
  ['a photo with a focus past 100', slide('photo-panel', panel(img(`src="${PHOTO}" alt="Een foto" data-focus="50 120"`))), ['veld "photo": data-focus="50 120" is geen plek; schrijf één of twee getallen van 0 tot 100, zoals "60 30"']],
  ['a photo in a <div>', slide('photo-panel', panel(`<div data-field="photo"><img src="${PHOTO}" alt="Een foto" /></div>`)), ['veld "photo" is een <img>, nu een <div>']],
  ['a photo without alt', slide('photo-panel', panel(img(`src="${PHOTO}"`))), ['veld "photo": de foto heeft een alt-tekst, nu geen']],
  ['a photo with an alt of only a space', slide('photo-panel', panel(img(`src="${PHOTO}" alt=" "`))), ['veld "photo": de foto heeft een alt-tekst, nu geen']],
  // An empty alt is how a photo that only sets the mood says so.
  ['a photo with an empty alt', slide('photo-panel', panel(img(`src="${PHOTO}" alt=""`))), []],
  ['photos of a wall with an empty alt', slide('photo-wall', `<div data-field="photos">${`<figure><img src="${PHOTO}" alt="" /></figure>`.repeat(4)}</div>`), []],
  ['a photo that does not load', slide('photo-panel', panel(img('src="/bestaat-niet.jpg" alt="Een foto"'))), ['veld "photo": de foto /bestaat-niet.jpg laadt niet']],
  ['the photos of a wall', slide('photo-wall', wall(4)), []],
  ['a photo of a wall without its figure', slide('photo-wall', `<div data-field="photos">${`<figure><img src="${PHOTO}" alt="Een foto" /></figure>`.repeat(3)}<img src="${PHOTO}" alt="Een foto" /></div>`), ['veld "photos": elke foto staat in een eigen <figure>, nu 1 niet']],
  ['photos of a wall without their figures', slide('photo-wall', `<div data-field="photos">${`<img src="${PHOTO}" alt="Een foto" />`.repeat(4)}</div>`), ['veld "photos": elke foto staat in een eigen <figure>, nu geen']],
  ['captions longer than a line', slide('photo-wall', `<div data-field="photos">${`<figure><img src="${PHOTO}" alt="Een foto" /><figcaption>${words(30)}</figcaption></figure>`.repeat(4)}</div>`), ['4 bijschriften in "photos" zijn langer dan één regel: maak ze korter']],
  // The title of a quote on a photo is hidden: the quote itself is what is too long.
  ['a quote on a photo that is too long', slide('photo-quote', `<img data-field="photo" src="${PHOTO}" alt="Een foto" /><blockquote data-field="quote"><p>${words(50)}</p></blockquote><p data-field="source">Een naam</p>`), ['veld "quote" (50 woorden, hoogstens 40) en veld "source" vallen van de dia: maak de tekst korter']],
  ['a photo too few', slide('photo-wall', wall(3)), [`veld "photos" heeft 4 foto's, nu 3`]],
  ['a title slide without a photo', slide('blue-title', '<h1>Een titel</h1><p data-field="subtitle">Een ondertitel</p>'), []],
  // The number of a divider gives way to the text below; what counts is whether it touches it.
  ['a divider with a full title and text', slide('plain-divider', `<span data-field="number">1</span><p data-field="label">Een label</p><h1>${words(8)}</h1><p data-field="text">${words(24)}</p>`), []],
  ['a divider on blue with a full title and text', slide('blue-divider', `<span data-field="number">1</span><p data-field="label">Een label</p><h1>${words(8)}</h1><p data-field="text">${words(24)}</p>`), []],
  ['a divider whose title pushes into the number', slide('plain-divider', `<span data-field="number">1</span><p data-field="label">Een label</p><h1>${long(6)}</h1><p data-field="text">${long(10)}</p>`), ['veld "number" raakt veld "label" en de titel: maak de titel of de tekst korter']],
  ['a divider whose title past its words pushes into the number', slide('plain-divider', `<span data-field="number">1</span><p data-field="label">Een label</p><h1>${words(16)}</h1><p data-field="text">${words(24)}</p>`), ['de titel heeft hoogstens 8 woorden, nu 16: veld "number" raakt veld "label": maak de titel korter']],
  ['a number of a divider too wide for the slide', slide('plain-divider', '<span data-field="number">1234567</span><h1>Een hoofdstuk</h1>'), ['veld "number" past niet: maak het korter']],
  ['a chapter on blue, without a photo', slide('blue-divider', '<span data-field="number">1</span><h1>Een hoofdstuk</h1>'), []],
  ['a closing without a photo', slide('blue-closing', '<h1>Bedankt</h1><p data-field="text">Een zin.</p><div data-field="contact"><p>Een naam</p></div>'), []],

  ['a chart field without a chart', slide('band-chart', '<div data-field="chart"><p>Een zin.</p></div>'), ['veld "chart" is een <lintje-chart>, nu geen']],
  ['a chart of its shape', slide('band-chart', chart({ kind: 'dumbbell', fromLabel: '2025', toLabel: '2026', rows: [{ label: 'Noord', from: 210, to: 130 }] })), []],
  // A chart stands where the grid puts it: a title above it does not push it.
  ['a chart too high for the slide', slide('band-chart', chart({ kind: 'heatmap', columnLabels: ['A', 'B', 'C', 'D', 'E'], rowLabels: ['1', '2', '3', '4', '5', '6', '7', '8'], values: Array.from({ length: 8 }, () => [1, 2, 3, 4, 5]) })), ['veld "chart" is te hoog voor de dia: minder rijen of een andere soort']],
  ['a source on two lines', slide('band-chart', `${chart({ kind: 'bar', labels: ['A'], values: [1], color: 'sky-blue' })}<p data-field="source">${long(8)}</p>`), ['veld "source" staat op één regel, nu op 2: maak het korter']],
  ['a chart whose JSON does not parse', slide('band-chart', chart('{ "chart": { "kind": "bar", }')), ['veld "chart": de JSON is ongeldig']],
  ['a chart without its chart', slide('band-chart', chart('{ "description": "Een grafiek" }')), ['veld "chart": de JSON heeft geen "chart"']],
  ['a chart without a kind', slide('band-chart', chart({ labels: ['A'], values: [1] })), ['veld "chart": de grafiek heeft geen "kind"']],
  ['a chart of an unknown kind', slide('band-chart', chart({ kind: 'taart', labels: ['A'], values: [1] })), ['veld "chart": onbekende grafieksoort "taart"']],
  ['a chart without a list of its kind', slide('band-chart', chart({ kind: 'grouped-bar', labels: ['A'] })), ['veld "chart": grouped-bar heeft een lijst in "series"']],
  ['a chart with the fields of another kind', slide('band-chart', chart({ kind: 'horizontal-bar', labels: ['A'], values: [1] })), ['veld "chart": horizontal-bar heeft een lijst in "rows"']],
  ['a chart with a series without values', slide('band-chart', chart({ kind: 'line', labels: ['A'], series: [{ label: 'Een', values: [1] }, { label: 'Twee' }] })), ['veld "chart": line heeft een lijst in "series[1].values"']],
  // One chart, one finding, however much of its shape is wrong.
  ['a chart without a list and with text for numbers', slide('band-chart', chart({ kind: 'bar', values: ['84'] })), ['veld "chart": bar heeft een lijst in "labels" en alleen getallen of null in "values"']],
  ['a chart without two numbers', slide('band-chart', chart({ kind: 'target-progress', rows: [{ label: 'Noord' }, { label: 'Oost', value: '84' }] })), ['veld "chart": target-progress heeft getallen in "rows[0].value" en "rows[1].value"']],
  ...Object.entries(WRONG_CHARTS).map(([kind, [spec, message]]) => [`a ${kind} chart of the wrong shape`, slide('band-chart', chart({ kind, ...spec })), [`veld "chart": ${message}`]]),
  ['bars with null for a missing figure', slide('band-chart', chart({ kind: 'grouped-bar', labels: ['A', 'B'], series: [{ label: 'Een', values: [1, null], color: 'sky-blue' }] })), []],
  ['parts with null for a missing figure', slide('band-chart', chart({ kind: 'pie', segments: [{ label: 'A', value: 1, color: 'sky-blue' }, { label: 'B', value: null, color: 'orange' }] })), []],
  ['bars below zero', slide('band-chart', chart({ kind: 'bar', labels: ['A', 'B'], values: [4, -2], color: 'sky-blue' })), []],
  ['bars whose names all fit', slide('band-chart', chart({ kind: 'bar', labels: OFFICES, values: OFFICES.map(() => 1), color: 'sky-blue' })), []],
  ['bars that lose a name under the axis', slide('band-chart', chart({ kind: 'bar', labels: LONG_OFFICES, values: LONG_OFFICES.map(() => 1), color: 'sky-blue' })), ['veld "chart": onder de as past geen naam bij "Oost", "Gemeenschappelijk loket voor ondernemers en verenigingen", "Kust" en nog 1: maak de namen korter of neem horizontal-bar']],
  ['bars of two variables that lose a name', slide('band-chart', chart({ kind: 'grouped-bar', labels: LONG_OFFICES, series: ['sky-blue', 'orange'].map((color) => ({ label: color, color, values: LONG_OFFICES.map(() => 1) })) })), ['veld "chart": onder de as past geen naam bij "Oost", "Gemeenschappelijk loket voor ondernemers en verenigingen", "Kust" en nog 1: maak de namen korter of neem minder categorieën']],
  ['years as numbers', slide('band-chart', chart({ kind: 'bar', labels: [2025, 2026], values: [1, 2], color: 'sky-blue' })), []],
  ['hours as numbers in a heatmap', slide('band-chart', chart({ kind: 'heatmap', columnLabels: [9, 10], rowLabels: [1, 2], values: [[1, 2], [3, 4]] })), []],
  ['a line that skips moments under the axis', slide('band-chart', chart({ kind: 'line', labels: Array.from({ length: 60 }, (_, day) => `dag ${day + 1}`), series: [{ label: 'Een', values: Array.from({ length: 60 }, () => 1), color: 'sky-blue' }] })), []],
  ['a chart with null for a missing figure', slide('band-chart', chart({ kind: 'line', labels: ['A', 'B'], series: [{ label: 'Een', values: [1, null], color: 'sky-blue' }] })), []],
  ['a chart without a description', slide('band-chart', chart('{ "chart": { "kind": "bar", "labels": ["A"], "values": [1] } }')), ['veld "chart": de grafiek heeft geen "description": zeg de cijfers in woorden']],
  ['a chart with a colour code', slide('band-chart', chart({ kind: 'pie', segments: [{ label: 'A', value: 1, color: 'sky-blue' }, { label: 'B', value: 2, color: '#ff0000' }] })), ['veld "chart": de kleur "#ff0000" in "segments[1].color" is geen naam van Lintje; neem er een zoals "sky-blue"']],
  ['a chart with a role and the comparison grey', slide('band-chart', chart({ kind: 'grouped-bar', labels: ['A'], series: [{ label: 'Oud', values: [1], color: 'var(--color-chart-secondary)' }, { label: 'Nieuw', values: [2], color: 'emphasis' }] })), []],
  ['a chart with two variables without a colour', slide('band-chart', chart({ kind: 'grouped-bar', labels: ['A'], series: [{ label: 'Oud', values: [1] }, { label: 'Nieuw', values: [2], color: 'sky-blue' }, { label: 'Ander', values: [3] }] })), ['veld "chart": 2 reeksen zonder kleur ("Oud", "Ander"): geef elke reeks de kleur van haar variabele']],
  ['a chart with one variable and a comparison, without a colour', slide('band-chart', chart({ kind: 'line', labels: ['A'], series: [{ label: 'Nu', values: [1] }, { label: 'Vorig jaar', values: [2], comparison: true }] })), []],
  ['grouped bars with a comparison, without a colour', slide('band-chart', chart({ kind: 'grouped-bar', labels: ['A'], series: [{ label: 'Oud', values: [1], comparison: true }, { label: 'Nieuw', values: [2] }] })), []],
  ['parts of one total, which take the tints of one colour', slide('band-chart', chart({ kind: 'stacked-area', labels: ['A'], series: [{ label: 'Een', values: [1] }, { label: 'Twee', values: [2] }], color: 'sky-blue' })), []],
  ['a table of the most rows', slide('band-table', table(6)), []],
  ['a table field without a table', slide('band-table', '<div data-field="table"><p>Een zin.</p></div>'), ['veld "table" is een <table>, nu geen']],
  ['a table without a caption', slide('band-table', table(3, '')), ['veld "table": de tabel heeft een <caption>, nu geen']],
  ['a table past its rows', slide('band-table', table(7)), ['veld "table": hoogstens 6 rijen, nu 7']],
  // Too many rows is the one finding, also when they run off the slide.
  ['a table far past its rows', slide('band-table', table(14)), ['veld "table": hoogstens 6 rijen, nu 14']],
  ['a table whose cells are too long', slide('band-table', `<div data-field="table"><table><caption>Een tabel</caption><tbody>${`<tr><th scope="row">${long(3)}</th><td>${long(6)}</td></tr>`.repeat(6)}</tbody></table></div>`), ['veld "table" past niet: minder rijen of kortere cellen']],
  ['a table without rows', slide('band-table', '<div data-field="table"><table><caption>Een tabel</caption><thead><tr><th scope="col">Kop</th></tr></thead></table></div>'), ['veld "table": de tabel heeft geen rijen']],
  ['a table with a head cell without scope', slide('band-table', '<div data-field="table"><table><caption>Een tabel</caption><thead><tr><th>Kop</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table></div>'), ['veld "table": een <th> zonder scope; zet scope="col" of scope="row"']],

  ['a tag that is no text', slide('band-list', list({ intro: '<p data-field="intro">Een <u>zin</u>.</p>' })), ['veld "intro": <u> hoort niet in tekst']],
  ['cards in a <div>, not a list', slide('plain-three-cards', `<div data-field="cards">${'<div><h3>Kop</h3><p>Een zin.</p></div>'.repeat(3)}</div>`), ['veld "cards": <div> hoort niet in tekst']],
  ['a point too few', slide('band-list', list({ points: ['Een', 'Twee'] })), ['veld "points" heeft 3 tot 5 punten, nu 2']],
  ['a point too many', slide('band-list', list({ points: ['Een', 'Twee', 'Drie', 'Vier', 'Vijf', 'Zes'] })), ['veld "points" heeft 3 tot 5 punten, nu 6']],
  ['a card too few', slide('plain-three-cards', cards(['Een zin.', 'Een zin.'])), ['veld "cards" heeft 3 punten, nu 2']],
  ['a card too many', slide('plain-three-cards', cards(['Een zin.', 'Een zin.', 'Een zin.', 'Een zin.'])), ['veld "cards" heeft 3 punten, nu 4']],
  ['a card too many, past its words', slide('plain-three-cards', cards([words(20), words(20), words(20), words(20)])), ['veld "cards" heeft 3 punten, nu 4', 'veld "cards": hoogstens 60 woorden, nu 84']],
  ['a class in the content', slide('band-list', list({ intro: '<p data-field="intro" class="groot">Een zin.</p>' })), ['<p class>: de opmaak komt uit de indeling']],
  ['a class on the slide', slide('band-list', list()).replace('class="slide"', 'class="slide groot"'), ['<section class>: de opmaak komt uit de indeling']],
  ['a style on the slide', slide('band-list', list(), 'style="background: red"'), ['<section style>: de opmaak komt uit de indeling']],
  ['a style in the content', slide('band-list', list({ intro: '<p data-field="intro" style="color: red">Een zin.</p>' })), ['<p style>: de opmaak komt uit de indeling']],

  ['a field of the most words', slide('band-list', list({ intro: `<p data-field="intro">${words(24)}</p>` })), []],
  // Two blocks that stand against each other in the markup are still two words.
  ['a field past its words, without white space between its points', slide('band-list', `<p data-field="intro">Een zin.</p><ul data-field="points"><li>${words(17)}</li><li>${words(17)}</li><li>${words(17)}</li></ul>`), ['veld "points": hoogstens 50 woorden, nu 51']],
  ['a dash between spaces, which is no word', slide('band-list', list({ intro: `<p data-field="intro">${words(12)} – ${words(12)}</p>` })), []],
  ['a word in two parts', slide('band-list', list({ intro: `<p data-field="intro">${words(23)} on<strong>geveer</strong></p>` })), []],
  ['a field past its words that still fits', slide('band-list', list({ intro: `<p data-field="intro">${words(25)}</p>` })), ['veld "intro": hoogstens 24 woorden, nu 25']],
  // One cause, one finding: the words and the box of a field come together.
  ['a field past its words that does not fit', slide('band-list', list({ intro: `<p data-field="intro">${words(300)}</p>` })), ['veld "intro" past niet (300 woorden, hoogstens 24): maak de tekst korter']],
  // A long word breaks with a hyphen; a run of digits, like a code or a number, does not.
  ['a field within its words that does not fit', slide('band-list', list({ points: ['Een', '1'.repeat(300), 'Drie'] })), ['veld "points" past niet: maak de tekst korter']],
  ['a point past the words of its field', slide('band-list', list({ points: ['Een', words(200), 'Drie'] })), ['veld "points" past niet (202 woorden, hoogstens 50): maak de tekst korter']],
  ['a point that does not fit', slide('plain-three-cards', cards([words(50), 'Een zin.', 'Een zin.'])), ['een punt in "cards" past niet: maak de tekst korter']],
  ['a point that does not fit in a field past its words', slide('plain-three-cards', cards([words(70), 'Een zin.', 'Een zin.'])), ['veld "cards" past niet (77 woorden, hoogstens 60): maak de tekst korter']],
  ['two points that do not fit', slide('plain-three-cards', cards([words(27), words(27), 'Een zin.'])), ['2 punten in "cards" passen niet: maak de tekst korter']],
  ['a title that does not fit', slide('plain-three-cards', `<h1>${long(10)}</h1>${cards(['Een zin.', 'Een zin.', 'Een zin.'])}`), ['de titel past niet: maak de tekst korter']],
  ['a title that runs off the top of the band', slide('band-list', `<h1>${long(16)}</h1>${list()}`), ['de titel past niet: maak de tekst korter']],
  // A long title takes the room of the field below: a title of one word would let it fit.
  ['a title that leaves a field too little room', slide('half-photo-left', `<h1>${long(5)}</h1><img data-field="photo" src="${PHOTO}" alt="Een foto" /><div data-field="text"><p>${words(20)}</p><ul><li>${words(12)}</li><li>${words(12)}</li><li>${words(12)}</li></ul></div>`), ['veld "text" past niet: maak de titel of de tekst korter']],
  ['a title past its words that does not fit', slide('plain-three-cards', `<h1>${words(40)}</h1>${cards(['Een zin.', 'Een zin.', 'Een zin.'])}`), ['de titel past niet (40 woorden, hoogstens 16): maak de tekst korter']],
  // Everything a long title pushes off the slide stands in one finding.
  ['a title past its words that pushes the rest off the slide', slide('photo-title', `<img data-field="photo" src="${PHOTO}" alt="Een foto" /><h1>${long(16)}</h1><p data-field="subtitle">Een ondertitel</p>`), ['de titel heeft hoogstens 4 woorden, nu 16: veld "photo" en veld "subtitle" vallen van de dia']],
  ['a title past its words that pushes the rest off a title slide without a photo', slide('blue-title', `<h1>${long(16)}</h1><p data-field="subtitle">Een ondertitel</p>`), ['de titel heeft hoogstens 4 woorden, nu 16: veld "subtitle" valt van de dia']],
  ['a title that pushes the rest off the slide', slide('blue-statement', `<h1>${long(12)}</h1><p data-field="question">Een vraag.</p>`), ['de titel en veld "question" vallen van de dia: maak de titel korter']],
]

describe('the check of a slide', () => {
  let theatre
  /** @type {Map<number, string[]>} */
  const perSlide = new Map()

  before(async () => {
    theatre = await stage()
    const page = await theatre.open(deck(CASES.map(([, html]) => html)))
    for (const { slide: number, message } of await page.evaluate(() => window.slidesCheck())) {
      perSlide.set(number, [...(perSlide.get(number) ?? []), message])
    }
    await page.close()
  })
  after(() => theatre.close())

  for (const [index, [what, , expected]] of CASES.entries()) {
    it(what, () => assert.deepEqual(perSlide.get(index + 1) ?? [], expected))
  }
})

// Whoever meets a finding looks it up in the skill: each one matches a row of its table, where …
// stands for anything.
it('has every finding in the table of the skill', async () => {
  const skill = await readFile(new URL('../skills/lintje-slides/SKILL.md', import.meta.url), 'utf8')
  const table = skill.slice(skill.indexOf('## Meldingen'), skill.indexOf('## Presenteren'))
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const rows = [...table.matchAll(/^\| (.+?) \| .+ \|$/gm)].flatMap(([, cell]) =>
    [...cell.matchAll(/`([^`]+)`/g)].map(([, code]) => new RegExp(code.split('…').map(escape).join('.*'))),
  )
  const messages = [...new Set(CASES.flatMap(([, , expected]) => expected))]
  assert.deepEqual(messages.filter((message) => !rows.some((row) => row.test(message))), [])
})

// Lintje's own list of kinds, so that a kind it adds needs a row above.
it('has a chart of the wrong shape for every kind of chart in Lintje', async () => {
  const types = await readFile(new URL('../node_modules/lintje/dist-elements/types/components/shared/charts/shared/types.d.ts', import.meta.url), 'utf8')
  const start = types.indexOf('export type ChartSpec')
  const spec = types.slice(start, types.indexOf('\nexport ', start + 1))
  const kinds = [...spec.matchAll(/kind: '([a-z-]+)'/g)].map(([, kind]) => kind)
  assert.deepEqual(Object.keys(WRONG_CHARTS).toSorted(), kinds.toSorted())
})

describe('the findings on the slide', () => {
  let theatre
  before(async () => (theatre = await stage()))
  after(() => theatre.close())

  const faulty = deck([slide('band-list', list()), slide('band-list', list({ intro: `<p data-field="intro">${words(25)}</p>` }))])

  it('stay off the slide without ?check', async () => {
    const page = await theatre.open(faulty)
    assert.equal(await page.locator('.slide__findings, .is-error').count(), 0)
  })

  it('show as a notice on their slide, with the field marked', async () => {
    const page = await theatre.open(faulty, { query: '?check' })
    assert.equal(await page.locator('.slide:nth-of-type(1) .slide__findings').count(), 0)
    const notices = page.locator('.slide:nth-of-type(2) .slide__findings lintje-announcement')
    assert.equal(await notices.count(), 1)
    assert.deepEqual(await notices.first().evaluate((notice) => notice.data), { kind: 'error', text: 'veld "intro": hoogstens 24 woorden, nu 25', dismissible: false })
    assert.deepEqual(await page.locator('.is-error').evaluateAll((marked) => marked.map((element) => element.dataset.field)), ['intro'])
  })

  // The mark of a finding is a class, and no styling in the content.
  it('do not change what the check finds next', async () => {
    const page = await theatre.open(faulty, { query: '?check' })
    assert.deepEqual(await findings(page), ['dia 2: veld "intro": hoogstens 24 woorden, nu 25'])
  })
})

describe('the check of the deck', () => {
  let theatre
  before(async () => (theatre = await stage()))
  after(() => theatre.close())

  it('reports a chapter too long for the footer once, where it starts', async () => {
    const page = await theatre.open(deck([slide('band-list', list()), slide('band-list', list(), `data-chapter="2 ${long(8)}"`), slide('band-list', list())]))
    assert.deepEqual(await findings(page), [`dia 2: data-chapter="2 ${long(8)}" past niet in de voet: een nummer en één of twee woorden`])
  })

  it('reports a title too long for the footer once', async () => {
    const page = await theatre.open(deck([slide('band-list', list()), slide('band-list', list())], { title: long(12) }))
    assert.deepEqual(await findings(page), ['dia 1: de <title> past niet in de voet: maak hem korter'])
  })

  it('reports a theme that does not exist with its first slide', async () => {
    const page = await theatre.open(deck([slide('band-list', list()), slide('band-list', list())]).replace('data-theme="rijksoverheid"', 'data-theme="politie"'))
    assert.deepEqual(await findings(page), ['dia 1: data-theme="politie" bestaat niet; wel: rijksoverheid, marechaussee, defensie, landmacht, marine, luchtmacht'])
  })

  it('reports an emblem that is not the theme’s with its first slide, and not a name beside it', async () => {
    const page = await theatre.open(deck([slide('band-list', list())], { body: 'data-emblem="embleem-defensie" data-organisation="Een dienst"' }))
    assert.deepEqual(await findings(page), ['dia 1: data-emblem="embleem-defensie" is niet het embleem van het thema rijksoverheid: haal data-emblem weg, het embleem volgt data-theme'])
    const own = await theatre.open(deck([slide('band-list', list())], { body: 'data-emblem="embleem-rijksoverheid" data-organisation="Een dienst"' }))
    assert.deepEqual(await findings(own), [])
  })

  it('reports a side for the controls that does not exist with its first slide', async () => {
    const page = await theatre.open(deck([slide('band-list', list())], { body: 'data-controls="midden"' }))
    assert.deepEqual(await findings(page), ['dia 1: data-controls="midden" bestaat niet; wel: bottom, top, left, right'])
  })

  it('reports a page without slides', async () => {
    const page = await theatre.open(deck([`<section class="dia" data-layout="band-list"><h1>Titel</h1>${list()}</section>`]))
    assert.deepEqual(await page.evaluate(() => window.slidesCheck()), [{ slide: 0, layout: '', message: 'geen <section class="slide"> gevonden: elke dia is een <section class="slide">' }])
  })

  // In the console the entrances play: the check measures each slide where its entrance ends.
  it('finds nothing in the example deck with its animations on', async () => {
    const context = await theatre.browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' })
    const page = await context.newPage()
    await page.goto(`${theatre.origin}/node_modules/@lintje/slides/examples/begrijpelijke-brieven.html`)
    await page.waitForSelector('html[data-slides-ready]', { state: 'attached' })
    assert.deepEqual(await findings(page), [])
    await context.close()
  })

  it('reports a page without a language with its first slide', async () => {
    const page = await theatre.open(deck([slide('band-list', list()), slide('band-list', list())]).replace(' lang="nl"', ''))
    assert.deepEqual(await findings(page), ['dia 1: het deck heeft geen taal: zet lang="nl" op <html>'])
  })
})
