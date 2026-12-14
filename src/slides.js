// Turns a page of <section class="slide" data-layout="…"> into a deck. Only the Lintje tags a
// deck draws load, each from its own file, so a bundle carries no more than that.
import { DATA_COLORS, characterKeys, setCharacterKeys, setIconSource } from '/node_modules/lintje/dist-elements/core.js'
import '/node_modules/lintje/dist-elements/tag/announcement.js'
import '/node_modules/lintje/dist-elements/tag/dialog.js'
import '/node_modules/lintje/dist-elements/tag/icon-button.js'
import '/node_modules/lintje/dist-elements/tag/key.js'
import '/node_modules/lintje/dist-elements/tag/logo.js'
import '/node_modules/lintje/dist-elements/tag/toggle.js'
import { LAYOUTS } from './layouts.js'

setIconSource({ base: new URL('/node_modules/lintje/dist-icons/', location.href).href })

// What each kind of chart cannot draw without, from Lintje's ChartSpec. A path that ends in `[]`
// is a list, `[]#` a list of numbers or null, a name a number and `name?` a number or null;
// `series[].values[]` is a list in every item of `series`.
const CHART_SHAPES = {
  line: ['labels[]', 'series[].values[]#'],
  bar: ['labels[]', 'values[]#'],
  'horizontal-bar': ['rows[].value?'],
  'target-progress': ['rows[].value?'],
  'grouped-bar': ['labels[]', 'series[].values[]#'],
  'stacked-bar': ['labels[]', 'series[].values[]#'],
  'stacked-area': ['labels[]', 'series[].values[]#'],
  pie: ['segments[].value?'],
  'dual-axis': ['labels[]', 'left.values[]#', 'right.values[]#'],
  scatter: ['series[].points[].x?', 'series[].points[].y?'],
  heatmap: ['columnLabels[]', 'rowLabels[]', 'values[][]#'],
  histogram: ['bins[].from', 'bins[].count?'],
  radar: ['axes[]', 'series[].values[]#', 'max'],
  dumbbell: ['rows[].from?', 'rows[].to?'],
  treemap: ['parts[]'],
  sankey: ['steps[].nodes[]', 'flows[].value?'],
}

// Kinds Lintje draws that do not read on a slide, with what to take instead.
const OFF_SLIDE = {
  'dual-axis': "neem twee dia's, of line als beide maten dezelfde eenheid hebben",
  radar: 'neem horizontal-bar of grouped-bar',
  treemap: 'neem pie of horizontal-bar',
  sankey: 'neem stacked-bar',
}

// A colour is a name from Lintje's list or a role; the comparison grey is its token.
const CHART_COLORS = new Set([...DATA_COLORS, 'other', 'remainder', 'emphasis'])
const isChartColor = (value) => CHART_COLORS.has(value) || /^var\(--color-chart-[a-z-]+\)$/.test(value)

/** The places in `value` that do not have the shape of `steps`, as paths into the JSON. */
function misshapen(value, [step, ...rest], at) {
  if (step === '[]') {
    if (!Array.isArray(value)) return [{ at, kind: 'list' }]
    if (rest[0] === '#') return value.every((item) => item === null || typeof item === 'number') ? [] : [{ at, kind: 'numbers' }]
    return rest.length ? value.flatMap((item, index) => misshapen(item, rest, `${at}[${index}]`)) : []
  }
  const name = step.replace(/\?$/, '')
  const here = at ? `${at}.${name}` : name
  if (rest.length) return misshapen(value?.[name], rest, here)
  const found = value?.[name]
  return typeof found === 'number' || (found === null && step.endsWith('?')) ? [] : [{ at: here, kind: 'number' }]
}

// A long list names a few and counts the rest.
const few = (names) => (names.length > 3 ? [...names.slice(0, 3), `nog ${names.length - 3}`] : names)
const and = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} en ${names.at(-1)}` : names[0])

/** Every "color" in a chart's JSON that is no colour of Lintje, with its path. */
function strangeColors(value, at) {
  if (Array.isArray(value)) return value.flatMap((item, index) => strangeColors(item, `${at}[${index}]`))
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, item]) => {
    const here = at ? `${at}.${key}` : key
    if (/color$/i.test(key) && typeof item === 'string') return isChartColor(item) ? [] : [{ at: here, color: item }]
    return strangeColors(item, here)
  })
}

/** Makes text of the years and hours someone wrote as numbers: Lintje takes a label as text only. */
function labelsAsText(value) {
  if (typeof value !== 'object' || value === null) return
  for (const [key, item] of Object.entries(value)) {
    if (key === 'label' && typeof item === 'number') value[key] = String(item)
    else if (/^(labels|columnLabels|rowLabels)$/.test(key) && Array.isArray(item)) value[key] = item.map((label) => (typeof label === 'number' ? String(label) : label))
    else labelsAsText(item)
  }
}

/** The variables of a chart that name no colour, by Lintje's own rule: a comparison is grey. */
function uncoloured(chart) {
  const series = ['line', 'grouped-bar', 'scatter', 'radar'].includes(chart.kind) ? chart.series : chart.kind === 'dual-axis' ? [chart.left, chart.right] : []
  const variables = series.filter((row) => !row.comparison)
  return variables.length > 1 ? variables.filter((row) => !row.color).map((row) => `"${row.label}"`) : []
}

/**
 * What is wrong with the JSON of a chart: `fatal` when Lintje cannot draw it, and then the one
 * message, since the rest follows from it.
 */
function chartProblems(json) {
  let data
  try {
    data = JSON.parse(json)
  } catch {
    return { fatal: true, messages: ['de JSON is ongeldig'] }
  }
  const fatal = (message) => ({ fatal: true, messages: [message] })
  const chart = data?.chart
  if (typeof chart !== 'object' || chart === null) return fatal('de JSON heeft geen "chart"')
  if (!Object.hasOwn(CHART_SHAPES, chart.kind)) return fatal(chart.kind ? `onbekende grafieksoort "${chart.kind}"` : 'de grafiek heeft geen "kind"')
  if (OFF_SLIDE[chart.kind]) return fatal(`"${chart.kind}" past niet op een dia; ${OFF_SLIDE[chart.kind]}`)
  const wrong = CHART_SHAPES[chart.kind].flatMap((path) => misshapen(chart, path.match(/[^.[\]#]+|\[\]|#/g), ''))
  const part = (kind, one, more) => {
    const names = wrong.filter((place) => place.kind === kind).map((place) => `"${place.at}"`)
    return names.length ? `${names.length > 1 ? more : one} in ${and(few(names))}` : ''
  }
  const parts = [part('list', 'een lijst', 'lijsten'), part('number', 'een getal', 'getallen'), part('numbers', 'alleen getallen of null', 'alleen getallen of null')].filter(Boolean)
  if (parts.length) return fatal(`${chart.kind} heeft ${parts.join(' en ')}`)
  const messages = []
  if (typeof data.description !== 'string' || !data.description.trim()) messages.push('de grafiek heeft geen "description": zeg de cijfers in woorden')
  for (const { at, color } of strangeColors(chart, '')) messages.push(`de kleur "${color}" in "${at}" is geen naam van Lintje; neem er een zoals "sky-blue"`)
  const bare = uncoloured(chart)
  if (bare.length) messages.push(`${bare.length === 1 ? '1 reeks' : `${bare.length} reeksen`} zonder kleur (${bare.join(', ')}): geef elke reeks de kleur van haar variabele`)
  labelsAsText(chart)
  // A slide has no room for Lintje's buttons to enlarge or download a chart.
  data.expandable = false
  data.download = false
  return { fatal: false, messages, json: JSON.stringify(data) }
}

// Lintje takes a chart's JSON out of the page as it reads it, and throws on a wrong shape at every
// render: the check reads it first, and a chart that cannot be drawn gets no data, so its finding
// is the one message.
const chartFindings = new WeakMap()
for (const chart of document.querySelectorAll('lintje-chart')) {
  const script = chart.querySelector(':scope > script[type="application/json"]')
  if (!script) continue
  const { fatal, messages, json } = chartProblems(script.textContent)
  if (messages.length) chartFindings.set(chart, messages)
  if (fatal) script.remove()
  else script.textContent = json
}
// A chart is the one Lintje tag a slide holds itself, and the largest: it loads only when there is one.
if (document.querySelector('lintje-chart')) await import('/node_modules/lintje/dist-elements/tag/chart.js')

const params = new URLSearchParams(location.search)
const deckMode = document.documentElement.dataset.mode
if (params.get('mode') === 'dark' || params.get('mode') === 'light') document.documentElement.dataset.mode = params.get('mode')

const slides = [...document.querySelectorAll('.slide')]
// The style and classes the author wrote on a slide and a photo with a focus: the deck adds its
// own classes, object-position and transform, and the check reads these, also when it runs later.
const authored = new Map(
  [...slides, ...document.querySelectorAll('.slide img[data-focus]')].map((node) => [node, { style: node.getAttribute('style'), classes: [...node.classList] }]),
)
// data-focus is "x y" in percent, the second optional.
const FOCUS = /^\s*(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?))?\s*$/
const focusOf = (img) => {
  const [, x, y = '50'] = img.dataset.focus.match(FOCUS) ?? []
  return x !== undefined && Number(x) <= 100 && Number(y) <= 100 ? `${x}% ${y}%` : null
}
const deck = document.title
// The chapter each slide stands in, as its footer says it; the speaker's view names it too.
const chapters = []
const organisations = {
  rijksoverheid: 'Rijksoverheid',
  marechaussee: 'Koninklijke Marechaussee',
  defensie: 'Ministerie van Defensie',
  landmacht: 'Koninklijke Landmacht',
  marine: 'Koninklijke Marine',
  luchtmacht: 'Koninklijke Luchtmacht',
}
// A theme from the URL counts only if it exists: another leaves the deck's own.
if (Object.hasOwn(organisations, params.get('theme'))) document.documentElement.dataset.theme = params.get('theme')

// A page without slides is no deck: it says so once, and stops before the controls, which need a slide.
if (!slides.length) {
  console.warn('@lintje/slides: geen <section class="slide"> op de pagina')
  window.slidesCheck = () => [{ slide: 0, layout: '', message: 'geen <section class="slide"> gevonden: elke dia is een <section class="slide">' }]
  document.documentElement.dataset.slidesReady = ''
  await new Promise(() => {})
}

// --- Building ----------------------------------------------------------------------------------

function build() {
  const theme = document.documentElement.dataset.theme ?? 'rijksoverheid'
  const emblem = document.body.dataset.emblem ?? `embleem-${theme}`
  const organisation = document.body.dataset.organisation ?? organisations[theme] ?? ''
  const date = document.body.dataset.date ?? ''
  let chapter = ''
  slides.forEach((slide, index) => {
    const layout = LAYOUTS[slide.dataset.layout]
    if (slide.dataset.chapter !== undefined) chapter = slide.dataset.chapter
    chapters[index] = chapter
    // The deck waits for every photo before it shows, and a lazy one off screen never comes.
    for (const img of slide.querySelectorAll('img[loading="lazy"]')) img.loading = 'eager'
    for (const img of slide.querySelectorAll('img[data-focus]')) {
      const focus = focusOf(img)
      if (focus) img.style.objectPosition = focus
    }
    // A table's column of figures aligns right: every body cell in it is a number.
    for (const table of slide.querySelectorAll('[data-field] table')) markFigures(table)
    // The slide's number, shown only in the overview; the tile's label already says it aloud.
    const number = document.createElement('span')
    number.className = 'slide__number'
    number.setAttribute('aria-hidden', 'true')
    number.textContent = String(index + 1)
    slide.append(number)
    if (!layout) return
    if (layout.logo) {
      const logo = document.createElement('lintje-logo')
      logo.className = 'slide__logo'
      logo.setAttribute('name', emblem)
      logo.setAttribute('alt', organisation)
      logo.setAttribute('width', '48')
      logo.toggleAttribute('open', true)
      slide.append(logo)
    }
    if (layout.footer !== false) {
      const foot = document.createElement('footer')
      foot.className = 'slide__footer'
      const left = document.createElement('span')
      left.textContent = [deck, chapter].filter(Boolean).join(' · ')
      const right = document.createElement('span')
      right.textContent = [date, String(index + 1)].filter(Boolean).join(' · ')
      foot.append(left, right)
      slide.append(foot)
    }
  })
}

function markFigures(table) {
  const rows = [...table.rows]
  const body = [...table.tBodies].flatMap((tbody) => [...tbody.rows])
  const columns = Math.max(...rows.map((row) => row.cells.length))
  for (let column = 0; column < columns; column++) {
    const cells = body.map((row) => row.cells[column]).filter(Boolean)
    if (!cells.length || !cells.every((cell) => /^[−\-+€$%\d.,\s]+$/.test(cell.textContent.trim()))) continue
    for (const row of rows) row.cells[column]?.setAttribute('data-numeric', '')
  }
}

// --- Checking ----------------------------------------------------------------------------------

const TEXT_TAGS = new Set(['P', 'UL', 'OL', 'LI', 'H3', 'H4', 'STRONG', 'EM', 'B', 'I', 'BR', 'A', 'MARK', 'SPAN', 'BLOCKQUOTE'])

const INLINE_TAGS = new Set(['STRONG', 'EM', 'B', 'I', 'A', 'MARK', 'SPAN'])

// The text as it reads: two blocks that stand against each other in the markup are still two words.
function text(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.data
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const inner = [...node.childNodes].map(text).join('')
  return INLINE_TAGS.has(node.tagName) ? inner : ` ${inner} `
}

// Only a piece with a letter or a figure is a word: a dash between spaces is not.
function words(element) {
  return text(element)
    .split(/\s+/)
    .filter((piece) => /[\p{L}\p{N}]/u.test(piece)).length
}

/** Reports what a field has against its kind; false when its fit says nothing more, as with a wrong number of points. */
function checkField(name, field, element, report) {
  const where = `veld "${name}"`
  const lists = element.matches('ul, ol') ? [element] : [...element.querySelectorAll(':scope > ul, :scope > ol')]
  if (field.kind === 'photo') {
    if (!element.matches('img')) {
      report(`${where} is een <img>, nu een <${element.tagName.toLowerCase()}>`)
      return false
    }
    checkImage(element, where, report)
  } else if (field.kind === 'photos') {
    const images = [...element.querySelectorAll('img')]
    // The layout lays out figures: a bare photo stands outside its grid.
    const bare = images.filter((img) => img.parentElement.tagName !== 'FIGURE' || img.parentElement.parentElement !== element).length
    if (bare) {
      report(`${where}: elke foto staat in een eigen <figure>, nu ${bare === images.length ? 'geen' : `${bare} niet`}`)
      return false
    }
    if (images.length !== field.count) report(`${where} heeft ${field.count} foto's, nu ${images.length}`)
    images.forEach((img) => checkImage(img, where, report))
  } else if (field.kind === 'chart') {
    const chart = element.matches('lintje-chart') ? element : element.querySelector('lintje-chart')
    if (!chart) report(`${where} is een <lintje-chart>, nu geen`)
    else {
      for (const message of chartFindings.get(chart) ?? []) report(`${where}: ${message}`)
      const names = (namelessBars.get(chart) ?? []).map((name) => `"${name}"`)
      if (names.length) report(`${where}: onder de as past geen naam bij ${and(few(names))}: maak de namen korter of neem ${chart.data.chart.kind === 'bar' ? 'horizontal-bar' : 'minder categorieën'}`)
    }
  } else if (field.kind === 'table') {
    const table = element.matches('table') ? element : element.querySelector('table')
    if (!table) report(`${where} is een <table>, nu geen`)
    else {
      if (!table.querySelector('caption')?.textContent.trim()) report(`${where}: de tabel heeft een <caption>, nu geen`)
      if (table.querySelector('th:not([scope])')) report(`${where}: een <th> zonder scope; zet scope="col" of scope="row"`)
      const rows = table.querySelectorAll('tbody tr').length
      if (!rows) report(`${where}: de tabel heeft geen rijen`)
      else if (field.items && rows > field.items[1]) report(`${where}: hoogstens ${field.items[1]} rijen, nu ${rows}`)
      // Too many rows is the finding; that they do not fit follows from it.
      if (!rows || (field.items && rows > field.items[1])) return false
    }
  } else {
    // A tag that does not belong is the finding: the points and the fit follow from it.
    const strange = new Set([...element.querySelectorAll('*')].filter((node) => !TEXT_TAGS.has(node.tagName)).map((node) => node.tagName.toLowerCase()))
    for (const tag of strange) report(`${where}: <${tag}> hoort niet in tekst`)
    if (strange.size) return false
    if (field.items) {
      const count = lists.reduce((sum, list) => sum + list.children.length, 0)
      const [min, max] = field.items
      if (count < min || count > max) {
        report(min === max ? `${where} heeft ${min} punten, nu ${count}` : `${where} heeft ${min} tot ${max} punten, nu ${count}`)
        return false
      }
    }
  }
  return true
}

// Two names one or two letters apart, or one inside the other: a typo of a field.
function similar(a, b) {
  if (Math.min(a.length, b.length) > 2 && (a.includes(b) || b.includes(a))) return true
  // Two letters apart only in a long name: "text" and "left" are two names, not a typo.
  const allowed = Math.min(a.length, b.length) > 5 ? 2 : 1
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length] <= allowed
}

function checkImage(img, where, report) {
  // alt="" marks a photo that only sets the mood; a missing alt is one forgotten.
  const alt = img.getAttribute('alt')
  if (alt === null || (alt !== '' && !alt.trim())) report(`${where}: de foto heeft een alt-tekst, nu geen`)
  if (img.hasAttribute('data-focus') && !focusOf(img)) report(`${where}: data-focus="${img.dataset.focus}" is geen plek; schrijf één of twee getallen van 0 tot 100, zoals "60 30"`)
  if (img.complete && img.naturalWidth === 0) report(`${where}: de foto ${img.getAttribute('src')} laadt niet`)
}

// An element that holds more than its box shows it in its scroll size. A tight line height lets
// the glyphs stand a little outside their lines, so a part of the font size is allowed.
function overflows(element) {
  const style = getComputedStyle(element)
  if (style.clipPath !== 'none') return false
  const slack = Math.max(2, Number.parseFloat(style.fontSize) * 0.15)
  return element.scrollHeight > element.clientHeight + slack || element.scrollWidth > element.clientWidth + slack
}

// The lines a text stands on: the text of an element wraps where its line boxes differ.
function lineCount(element) {
  const bottoms = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (walker.nextNode()) {
    range.selectNodeContents(walker.currentNode)
    for (const rect of range.getClientRects()) {
      if (rect.width && !bottoms.some((bottom) => Math.abs(bottom - rect.bottom) < rect.height / 2)) bottoms.push(rect.bottom)
    }
  }
  return bottoms.length
}

// Where the ink of a one-line text stands, from the font's own measures: its line box is larger.
function inkBox(element, scale) {
  const range = document.createRange()
  range.selectNodeContents(element)
  const line = range.getBoundingClientRect()
  const context = (inkBox.context ??= document.createElement('canvas').getContext('2d'))
  context.font = getComputedStyle(element).font
  const measure = context.measureText(element.textContent.trim())
  const baseline = line.top + measure.fontBoundingBoxAscent * scale
  return {
    top: baseline - measure.actualBoundingBoxAscent * scale,
    bottom: baseline + measure.actualBoundingBoxDescent * scale,
    left: line.left - measure.actualBoundingBoxLeft * scale,
    right: line.left + measure.actualBoundingBoxRight * scale,
  }
}

function checkSlide(slide) {
  const findings = []
  const report = (message, ...elements) => findings.push({ message, elements: elements.filter(Boolean) })
  const name = slide.dataset.layout
  const layout = LAYOUTS[name]
  if (!layout) {
    report(name ? `onbekende indeling "${name}"` : 'de dia heeft geen data-layout')
    return findings
  }
  const titles = slide.querySelectorAll(':scope > h1')
  // A title in another heading is that one finding, not also content outside a field.
  const heading = titles.length ? null : slide.querySelector(':scope > :is(h2, h3, h4, h5, h6):not([data-field])')
  if (heading) report(`de titel is een <h1>, nu een <${heading.tagName.toLowerCase()}>`, heading)
  else if (titles.length !== 1) report(`de dia heeft één <h1> als titel, nu ${titles.length || 'geen'}`)
  else if (!titles[0].textContent.trim()) report('de titel is leeg')

  // One cause, one finding: what the words, the box and the points of a field say comes together.
  const over = new Map()
  const limit = (owner, max) => {
    if (max && words(owner) > max) over.set(owner, [words(owner), max])
  }
  const title = titles.length === 1 ? titles[0] : null
  if (title) limit(title, layout.titleWords ?? 16)

  const seen = new Set()
  const unmeasured = new Set()
  // A field that is missing because it stands deeper or has a typo in its name is that one finding.
  const explained = new Set()
  const missing = Object.keys(layout.fields).filter((field) => !slide.querySelector(`:scope > [data-field="${field}"]`))
  for (const child of slide.children) {
    if (child === heading || child.matches('h1, aside[data-notes], .slide__footer, .slide__logo, .slide__findings, .slide__number')) continue
    const field = child.dataset.field
    if (field === undefined) {
      const inner = [...new Set([...child.querySelectorAll('[data-field]')].map((element) => element.dataset.field))].filter((name) => missing.includes(name))
      if (inner.length) {
        const fields = and(inner.map((name) => `veld "${name}"`))
        report(`${fields} ${inner.length > 1 ? 'staan' : 'staat'} niet direct in de dia: haal de <${child.tagName.toLowerCase()}> eromheen weg`, child)
        inner.forEach((name) => explained.add(name))
      } else report(`<${child.tagName.toLowerCase()}> zonder data-field: alles op een dia staat in een veld`, child)
    } else if (!layout.fields[field]) {
      const meant = missing.find((name) => !explained.has(name) && similar(name, field))
      if (meant) explained.add(meant)
      report(`"${field}" is geen veld van ${name}; ${meant ? `bedoel je "${meant}"?` : `wel: ${Object.keys(layout.fields).join(', ')}`}`, child)
    } else if (seen.has(field)) report(`veld "${field}" staat er twee keer`, child)
    else seen.add(field)
  }
  if ([...slide.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.data.trim())) {
    report('tekst zonder data-field: alles op een dia staat in een veld')
  }
  for (const [field, spec] of Object.entries(layout.fields)) {
    const element = slide.querySelector(`:scope > [data-field="${field}"]`)
    if (!element) {
      if (spec.required && !explained.has(field)) report(`veld "${field}" ontbreekt`)
      continue
    }
    if (!checkField(field, spec, element, (message) => report(message, element))) unmeasured.add(element)
    limit(element, spec.words)
  }
  // Styling belongs to the layout: a style or class in the content is a way around it.
  const own = authored.get(slide)
  if (own.classes.some((name) => name !== 'slide')) report('<section class>: de opmaak komt uit de indeling')
  if (own.style !== null) report('<section style>: de opmaak komt uit de indeling')
  for (const node of slide.querySelectorAll('[style], [class]')) {
    if (node.closest('lintje-chart, aside[data-notes], .slide__footer, .slide__logo, .slide__findings, .slide__number')) continue
    // The mark of an earlier finding is the check's own class.
    if ([...node.classList].some((name) => name !== 'is-error')) report(`<${node.tagName.toLowerCase()} class>: de opmaak komt uit de indeling`, node)
    const style = authored.has(node) ? authored.get(node).style : node.getAttribute('style')
    if (style !== null) report(`<${node.tagName.toLowerCase()} style>: de opmaak komt uit de indeling`, node)
  }
  // What does not fit: a box that overflows, a label on more lines than one, or a field past the frame.
  const wasCurrent = slide.classList.contains('is-current')
  slide.classList.add('is-current')
  // Being current starts the slide's entrance, which moves and clips what it opens: measure where it ends.
  for (const animation of slide.getAnimations({ subtree: true })) {
    if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish()
  }
  const frame = slide.getBoundingClientRect()
  const scale = frame.width / 1280
  const bottom = frame.top + (layout.footer === false ? 720 : 672) * scale
  const specOf = (owner) => (owner === title ? null : layout.fields[owner.dataset.field])
  const measure = () => {
    const states = new Map()
    const state = (owner) => {
      if (!states.has(owner)) states.set(owner, { tight: false, tightPoints: [], off: false, offPoints: [], lines: 0, captions: [] })
      return states.get(owner)
    }
    for (const element of slide.querySelectorAll(':scope > h1, :scope > [data-field], [data-field] li, [data-field] figure, [data-field] figcaption')) {
      const field = element.closest('[data-field]')?.dataset.field
      if (field && !layout.fields[field]) continue
      const owner = element.matches('h1, [data-field]') ? element : element.closest('[data-field]')
      // The layout is drawn for its own number of points and tags, and only for a field in the slide.
      if (unmeasured.has(owner) || owner.parentElement !== slide || specOf(owner)?.glyph) continue
      const here = state(owner)
      // A caption is a small label under its photo, on one line.
      if (element.matches('figcaption')) {
        if (lineCount(element) > 1) here.captions.push(element)
        continue
      }
      const box = element.getBoundingClientRect()
      if (overflows(element) || box.right > frame.right - 24 * scale + 1 || box.top < frame.top - 1) {
        if (element === owner) here.tight = true
        else here.tightPoints.push(element)
      }
      // A field that fits its own box but stands past the frame was pushed there.
      else if (box.bottom > bottom + 1) {
        if (element === owner) here.off = true
        else here.offPoints.push(element)
      }
      if (element === owner && specOf(owner)?.kind === 'label' && lineCount(element) > 1) here.lines = lineCount(element)
    }
    return states
  }
  const troubled = (state) => state && (state.tight || state.tightPoints.length || state.off || state.offPoints.length)
  const states = measure()
  // Whether the title is the cause: with a title of one word, does the field fit?
  const byTitle = new Set()
  const suspects = [...states].filter(([owner, state]) => owner !== title && troubled(state)).map(([owner]) => owner)
  if (title && suspects.length && words(title) > 1) {
    const kept = [...title.childNodes]
    title.textContent = 'Titel'
    const short = measure()
    title.replaceChildren(...kept)
    for (const owner of suspects) if (!troubled(short.get(owner))) byTitle.add(owner)
  }
  // A big figure in a row that gives way to the text below: what counts is whether it touches that text.
  let titleSaid = false
  for (const [field, spec] of Object.entries(layout.fields)) {
    const element = spec.glyph && slide.querySelector(`:scope > [data-field="${field}"]`)
    if (!element || unmeasured.has(element)) continue
    const ink = inkBox(element, scale)
    const touched = [...slide.querySelectorAll(':scope > h1, :scope > [data-field]')].filter((other) => {
      if (other === element || other.matches('img')) return false
      const box = other.getBoundingClientRect()
      return box.left < ink.right && box.right > ink.left && box.top < ink.bottom - 1 && box.bottom > ink.top
    })
    const names = touched.map((other) => (other === title ? 'de titel' : `veld "${other.dataset.field}"`))
    // A title past its words that pushes the text into the number is that one finding.
    const long = title && over.get(title)
    if (touched.length && long) titleSaid = true
    if (touched.length) {
      report(`${long ? `de titel heeft hoogstens ${long[1]} woorden, nu ${long[0]}: ` : ''}veld "${field}" raakt ${and(names)}: maak de titel${long ? '' : ' of de tekst'} korter`, element, ...touched)
    }
    else if (ink.top < frame.top - 1 || ink.right > frame.right - 24 * scale + 1) report(`veld "${field}" past niet: maak het korter`, element)
  }
  // What to do about a field that does not fit, by what it holds.
  const ADVICE = { table: 'minder rijen of kortere cellen' }
  const pushed = []
  let long = null
  for (const [owner, state] of states) {
    const isTitle = owner === title
    const kind = specOf(owner)?.kind
    const label = isTitle ? 'de titel' : `veld "${owner.dataset.field}"`
    const points = (list, one, more) =>
      list.length === 1 ? `een punt in "${owner.dataset.field}" ${one}` : `${list.length} punten in "${owner.dataset.field}" ${more}`
    const excess = over.get(owner)
    const count = excess ? `${excess[0]} woorden, hoogstens ${excess[1]}` : ''
    const advice = byTitle.has(owner) ? 'maak de titel of de tekst korter' : (ADVICE[kind] ?? 'maak de tekst korter')
    if (kind === 'chart' && (state.tight || (state.off && !byTitle.has(owner)))) {
      report(`${label} is te hoog voor de dia: minder rijen of een andere soort`, owner)
    } else if (state.tight || (excess && state.tightPoints.length)) {
      report(`${label} past niet${count && ` (${count})`}: ${advice}`, owner, ...state.tightPoints)
    } else if (state.tightPoints.length) {
      report(`${points(state.tightPoints, 'past', 'passen')} niet: ${advice}`, ...state.tightPoints)
    } else if (state.lines) {
      report(`${label} staat op één regel, nu op ${state.lines}${count && ` (${count})`}: maak het korter`, owner)
    } else if (state.captions.length) {
      const many = state.captions.length > 1
      report(`${many ? `${state.captions.length} bijschriften` : 'een bijschrift'} in "${owner.dataset.field}" ${many ? 'zijn' : 'is'} langer dan één regel: maak ${many ? 'ze' : 'het'} korter`, ...state.captions)
    } else {
      const cause = isTitle || byTitle.has(owner) ? 'title' : 'own'
      // A field past its words that runs off the slide by itself: its words are why, in the same finding.
      const ownWords = excess && !isTitle && state.off && cause === 'own'
      if (excess && isTitle) long = { message: `de titel heeft hoogstens ${excess[1]} woorden, nu ${excess[0]}`, owner }
      else if (excess && !ownWords) report(`${label}: hoogstens ${excess[1]} woorden, nu ${excess[0]}`, owner)
      if (state.off && owner === long?.owner) continue
      if (state.off) pushed.push({ name: ownWords ? `${label} (${count})` : label, elements: [owner], cause, kind })
      else if (state.offPoints.length) pushed.push({ name: points(state.offPoints, '', '').trim(), elements: state.offPoints, many: state.offPoints.length > 1, cause, kind })
    }
  }
  // A field that is not measured still has its words.
  for (const [owner, [count, max]] of over) {
    if (!states.has(owner)) report(`veld "${owner.dataset.field}": hoogstens ${max} woorden, nu ${count}`, owner)
  }
  const fall = (list, tail, lead = '', ...more) => {
    const names = and(list.map(({ name }) => name))
    const verb = list.length > 1 || list[0].many ? 'vallen' : 'valt'
    report(`${lead}${names} ${verb} van de dia${tail}`, ...more, ...list.flatMap(({ elements }) => elements))
  }
  // Everything the title pushes past the frame stands in one finding, with its words if it has too many.
  const pushedByTitle = pushed.filter(({ cause }) => cause === 'title')
  if (pushedByTitle.length) fall(pushedByTitle, long ? '' : ': maak de titel korter', long ? `${long.message}: ` : '', long?.owner)
  else if (long && !titleSaid) report(long.message, long.owner)
  // The rest stands where the layout puts it, and is too long itself; a photo there is pushed by that text.
  const itself = pushed.filter(({ cause }) => cause === 'own')
  const text = itself.filter(({ kind }) => kind !== 'photo' && kind !== 'photos')
  if (itself.length) fall(text.length ? text : itself, ': maak de tekst korter')
  footWraps.set(slide, [...slide.querySelectorAll(':scope > .slide__footer > span')].some((part) => lineCount(part) > 1))
  if (!wasCurrent) slide.classList.remove('is-current')
  return findings
}

// Slides whose footer runs onto a second line: the check reports it once per chapter.
const footWraps = new WeakMap()

// The bars Lintje draws without their name under the axis, for want of room: on a slide nobody can
// point at a bar to read it.
const namelessBars = new WeakMap()

// A chart measures itself only while it is displayed, so the slides with one stand beside the
// screen for a moment: out of sight, a chart keeps its entrance for when its slide comes.
async function measureCharts() {
  const charts = [...document.querySelectorAll('.slide lintje-chart')]
  if (presenting || !charts.length) return
  root.classList.add('slides-measuring')
  // The new size is seen after the first frame, and Lintje draws for it in the next. A page out of
  // sight (a tab behind, a frame below the fold) gets no frames: the deck starts without this rule.
  const late = new Promise((resolve) => setTimeout(resolve, 1000, 'late'))
  let frame = 0
  while (frame < 3 && (await Promise.race([new Promise(requestAnimationFrame), late])) !== 'late') frame++
  if (frame === 3) for (const chart of charts) namelessBars.set(chart, chart.thinnedLabels)
  root.classList.remove('slides-measuring')
}

/** Every finding in the deck, for scripts/check.mjs and the console. */
export function check() {
  const findings = slides.flatMap((slide, index) =>
    checkSlide(slide).map(({ message, elements }) => ({ slide: index + 1, layout: slide.dataset.layout ?? '', message, elements })),
  )
  // A footer on two lines is its chapter's, reported where the chapter starts; without one, the deck's title.
  const reported = new Set()
  slides.forEach((slide, index) => {
    const chapter = chapters[index]
    if (!footWraps.get(slide) || reported.has(chapter)) return
    reported.add(chapter)
    const start = chapter ? chapters.indexOf(chapter) : 0
    const message = chapter
      ? `data-chapter="${chapter}" past niet in de voet: een nummer en één of twee woorden`
      : 'de <title> past niet in de voet: maak hem korter'
    findings.push({ slide: start + 1, layout: slides[start].dataset.layout ?? '', message, elements: [] })
  })
  findings.sort((a, b) => a.slide - b.slide)
  // The deck's own choices are reported with its first slide.
  const controls = document.body.dataset.controls
  if (controls !== undefined && !SIDES.includes(controls)) {
    findings.unshift({ slide: 1, layout: slides[0]?.dataset.layout ?? '', message: `data-controls="${controls}" bestaat niet; wel: ${SIDES.join(', ')}`, elements: [] })
  }
  const theme = document.documentElement.dataset.theme
  // The emblem belongs to the theme; data-organisation is only the name beside it.
  const emblem = document.body.dataset.emblem
  const known = theme ?? 'rijksoverheid'
  if (emblem !== undefined && Object.hasOwn(organisations, known) && emblem !== `embleem-${known}`) {
    findings.unshift({ slide: 1, layout: slides[0].dataset.layout ?? '', message: `data-emblem="${emblem}" is niet het embleem van het thema ${known}: haal data-emblem weg, het embleem volgt data-theme`, elements: [] })
  }
  if (theme !== undefined && !Object.hasOwn(organisations, theme)) {
    findings.unshift({ slide: 1, layout: slides[0].dataset.layout ?? '', message: `data-theme="${theme}" bestaat niet; wel: ${Object.keys(organisations).join(', ')}`, elements: [] })
  }
  // Without a language a screen reader reads the deck in its own, and a tagged pdf has none.
  if (!document.documentElement.lang.trim()) {
    findings.unshift({ slide: 1, layout: slides[0]?.dataset.layout ?? '', message: 'het deck heeft geen taal: zet lang="nl" op <html>', elements: [] })
  }
  return findings
}

function showFindings(findings) {
  for (const old of document.querySelectorAll('.slide__findings')) old.remove()
  for (const old of document.querySelectorAll('.is-error')) old.classList.remove('is-error')
  for (const { slide, message, elements } of findings) {
    for (const element of elements) element.classList.add('is-error')
    const host = slides[slide - 1]
    let list = host.querySelector('.slide__findings')
    if (!list) {
      list = document.createElement('div')
      list.className = 'slide__findings'
      host.append(list)
    }
    const note = document.createElement('lintje-announcement')
    note.data = { kind: 'error', text: message, dismissible: false }
    list.append(note)
  }
}

// --- Presenting --------------------------------------------------------------------------------

const width = 1280
const height = 720

// The slide number lives in the URL (#3), so a reload or a link lands on the same slide.
function current() {
  const number = Number.parseInt(location.hash.slice(1), 10)
  return Number.isInteger(number) ? Math.min(Math.max(number, 1), slides.length) : 1
}

// Where the controls stand: the deck says so on `<body data-controls>`, the URL (`?controls=`) goes
// first, and a value that is no side leaves them at the bottom.
const SIDES = ['bottom', 'top', 'left', 'right']
const side = [params.get('controls'), document.body.dataset.controls].find((value) => SIDES.includes(value)) ?? 'bottom'

const nav = document.createElement('nav')
nav.className = 'slides-nav'
nav.dataset.side = side
nav.setAttribute('aria-label', "Dia's")
nav.innerHTML = `
  <lintje-icon-button variant="flat" class="slides-nav__previous" icon="functioneel-delta-naar-links" label="Vorige dia"></lintje-icon-button>
  <span class="slides-nav__count"></span>
  <lintje-icon-button variant="flat" class="slides-nav__next" icon="functioneel-delta-naar-rechts" label="Volgende dia"></lintje-icon-button>
  <lintje-icon-button variant="flat" class="slides-nav__mode" icon="functioneel-darkmode" label="Donker"></lintje-icon-button>
  <lintje-icon-button variant="flat" class="slides-nav__overview" icon="functioneel-tegelweergave" label="Alle dia's"></lintje-icon-button>
  <lintje-icon-button variant="flat" class="slides-nav__speaker" icon="activiteiten-presentatie-voor-groep" label="Sprekersweergave"></lintje-icon-button>
  <lintje-icon-button variant="flat" class="slides-nav__fullscreen" icon="multimedia-player-full-screen" label="Volledig scherm"></lintje-icon-button>
  <lintje-icon-button variant="flat" class="slides-nav__help" icon="functioneel-vraagteken" label="Sneltoetsen"></lintje-icon-button>`
document.body.append(nav)

// What a screen reader hears at each step: the number and the title, which the count alone lacks.
const status = document.createElement('p')
status.className = 'slides-status'
status.setAttribute('aria-live', 'polite')
document.body.append(status)

// The keys, for the help window; the keydown handler below does what they say.
const shortcuts = [
  [['→', '↓', 'PgDn', 'Spatie'], 'Volgende dia'],
  [['←', '↑', 'PgUp', 'Shift Spatie'], 'Vorige dia'],
  [['Home', 'End'], 'Eerste of laatste dia'],
  [['O'], "Alle dia's; Escape sluit het overzicht"],
  [['F'], 'Volledig scherm'],
  [['D'], 'Licht of donker'],
  [['S'], 'Sprekersweergave in een tweede venster'],
  [['?'], 'Deze sneltoetsen'],
]
// One-character keys can be switched off (WCAG 2.1.4); the choice is Lintje's, kept per browser.
const CHARACTER_HINT = 'Uit werken alleen de pijltjes, spatie, PageUp, PageDown, Home, End, Escape en de knoppen.'
const helpDialog = document.createElement('lintje-dialog')
helpDialog.setAttribute('heading', 'Sneltoetsen')
helpDialog.toggleAttribute('wide', true)
helpDialog.innerHTML = `<dl class="slides-keys">${shortcuts
  .map(([keys, what]) => `<div class="slides-keys__row"><dt class="slides-keys__keys">${keys.map((key) => `<lintje-key>${key}</lintje-key>`).join(' ')}</dt><dd class="slides-keys__what">${what}</dd></div>`)
  .join('')}</dl>
  <lintje-toggle slot="footer" label="Sneltoetsen van één teken" hint="${CHARACTER_HINT}"></lintje-toggle>`
const characterToggle = helpDialog.querySelector('lintje-toggle')
characterToggle.addEventListener('lintje-change', (event) => setCharacterKeys(event.detail.value))
helpDialog.addEventListener('lintje-close', () => (helpDialog.open = false))
document.body.append(helpDialog)

const blockedDialog = document.createElement('lintje-dialog')
blockedDialog.setAttribute('heading', 'Tweede venster tegengehouden')
blockedDialog.innerHTML = '<p>De browser hield de sprekersweergave tegen. Sta pop-ups toe voor deze pagina en open de sprekersweergave opnieuw met S of de knop in de balk.</p>'
blockedDialog.addEventListener('lintje-close', () => (blockedDialog.open = false))
document.body.append(blockedDialog)

function help() {
  characterToggle.checked = characterKeys()
  helpDialog.open = true
}

const count = nav.querySelector('.slides-nav__count')
const previous = nav.querySelector('.slides-nav__previous')
const next = nav.querySelector('.slides-nav__next')
const overviewButton = nav.querySelector('.slides-nav__overview')
const fullscreenButton = nav.querySelector('.slides-nav__fullscreen')
const modeButton = nav.querySelector('.slides-nav__mode')
const speakerButton = nav.querySelector('.slides-nav__speaker')
const helpButton = nav.querySelector('.slides-nav__help')
const root = document.documentElement

let shown = 0
function show(number, { entering = false } = {}) {
  shown = number
  // A slide that goes out of view takes the focus with it: the new one gets it instead.
  const focused = !overviewOpen() && slides.some((slide, index) => index !== number - 1 && slide.contains(document.activeElement))
  slides.forEach((slide, index) => {
    slide.classList.toggle('is-current', index === number - 1)
    slide.classList.toggle('is-next', index === number)
    slide.classList.toggle('is-entering', entering && index === number - 1)
  })
  count.textContent = `${number} / ${slides.length}`
  previous.disabled = number === 1
  next.disabled = number === slides.length
  const title = slides[number - 1]?.querySelector(':scope > h1')?.textContent.trim()
  document.title = `${presenting ? 'Spreker: ' : ''}${title ?? deck} (${number}/${slides.length})`
  if (!presenting) status.textContent = `Dia ${number} van ${slides.length}${title ? `: ${title}` : ''}`
  if (focused) focusSlide(slides[number - 1])
  if (presenting) speak(number)
  if (entering) built(slides[number - 1])
}

// A build plays once: when it ends or breaks off (the overview, print), the slide stands whole and
// does not build again when it comes back.
let builds = 0
function built(slide) {
  const build = ++builds
  Promise.allSettled(slide.getAnimations({ subtree: true }).map((animation) => animation.finished)).then(() => {
    if (build === builds) slide.classList.remove('is-entering')
  })
}

// A slide takes the focus only while it has it, so Tab never stops at a slide on its own.
function focusSlide(slide) {
  for (const other of slides) if (other !== slide && other.getAttribute('tabindex') === '-1') other.removeAttribute('tabindex')
  slide.tabIndex = -1
  // WebKit judges focusability on the style from before the slide became current: read it first.
  slide.getBoundingClientRect()
  slide.focus({ preventScroll: true })
}

function clamp(number) {
  return Math.min(Math.max(number, 1), slides.length)
}

function go(number) {
  const target = clamp(number)
  if (target !== current()) location.hash = String(target)
}

// Only one step forward builds the next slide up; back, a jump or the overview shows it whole.
let arriving = null
function forward() {
  if (current() < slides.length) arriving = current() + 1
  go(current() + 1)
}

function scale() {
  const factor = Math.min(innerWidth / width, innerHeight / height)
  const style = document.documentElement.style
  style.setProperty('--slide-scale', String(factor))
  // The controls stand in the margin beside the slide when it holds them, else in the footer's
  // band, the one place on the slide that keeps its middle free; there they shrink with the
  // slide, but never below a 24 px target.
  const block = (innerHeight - height * factor) / 2
  const inline = (innerWidth - width * factor) / 2
  const fits = (margin) => margin >= 44
  const placed = side === 'bottom' || fits(side === 'top' ? block : inline) ? side : 'bottom'
  nav.dataset.side = placed
  const room = (margin) => `${fits(margin) ? (margin - 42) / 2 : margin + 3 * factor}px`
  style.setProperty('--slides-nav-block', room(block))
  style.setProperty('--slides-nav-inline', room(inline))
  style.setProperty('--slides-nav-scale', String(placed === 'bottom' && !fits(block) ? Math.max(Math.min(factor, 1), 0.6) : 1))
}

// A frame without permission (an iframe without allow="fullscreen") has no full screen at all.
function fullscreen() {
  if (!document.fullscreenEnabled) return
  const change = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()
  change.catch(() => {})
}

// Light or dark lives in the URL (?mode=dark) like the slide number, so a link keeps it.
function mode(dark = root.dataset.mode !== 'dark', { quiet = false } = {}) {
  root.dataset.mode = dark ? 'dark' : 'light'
  modeButton.pressed = dark
  const url = new URL(location.href)
  url.searchParams.set('mode', dark ? 'dark' : 'light')
  history.replaceState(null, '', url)
  if (!quiet) tell()
}

// Each step is an entry in the history, and Back can land on one from before the last D: the
// screen keeps its mode and the entry is written to match, so a reload or a link keeps it too.
function keepMode() {
  const url = new URL(location.href)
  if ((url.searchParams.get('mode') ?? deckMode) === root.dataset.mode) return
  url.searchParams.set('mode', root.dataset.mode)
  history.replaceState(null, '', url)
}

// --- The speaker's view ------------------------------------------------------------------------

// `?presenter` is the same deck in a second window: the slide now, the next one, the notes and the
// time. The two windows keep each other on the same slide and mode. A BroadcastChannel reaches the
// other window after either reloads; postMessage between opener and popup also works over file://,
// where a channel may not.
const presenting = params.has('presenter')
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(`lintje-slides ${location.pathname}`) : null
let speakerWindow = null

function peers() {
  return [window.opener, speakerWindow].filter((peer) => peer && !peer.closed)
}

// Each message comes twice, by channel and by postMessage, and two quick steps can cross: a window
// follows only a message newer than the last it sent or followed, and does not pass it on.
let latest = 0
let following = null

// Only the deck's own origin hears a step. A file has no origin postMessage can name, and how a
// browser names one differs, so over file:// any file counts.
const local = location.protocol === 'file:'
const origin = local ? '*' : location.origin
const ours = (from) => (local ? from === 'null' || from.startsWith('file:') : from === location.origin)

function tell({ forward = false } = {}) {
  latest = Math.max(Date.now(), latest + 1)
  const message = { lintjeSlides: 1, at: latest, slide: current(), forward, dark: root.dataset.mode === 'dark' }
  channel?.postMessage(message)
  for (const peer of peers()) peer.postMessage(message, origin)
}

function heard(message) {
  // A time far ahead would silence every later message until this window caught up with it.
  if (message?.lintjeSlides !== 1 || !(message.at > latest) || message.at > Date.now() + 60_000) return
  latest = message.at
  if (message.dark !== (root.dataset.mode === 'dark')) mode(message.dark, { quiet: true })
  // A window with fewer slides stops at its last one and must not send that number back.
  const target = clamp(message.slide)
  if (target !== current()) following = target
  if (message.forward === true && target === current() + 1) arriving = target
  go(target)
}

channel?.addEventListener('message', (event) => heard(event.data))
addEventListener('message', (event) => {
  if (!event.source || event.source === window || !ours(event.origin) || event.data?.lintjeSlides !== 1) return
  // Over file:// a reloaded deck has lost its speaker window; the window that writes to it is that.
  if (!presenting && event.source !== window.opener) speakerWindow = event.source
  heard(event.data)
})

function openSpeaker() {
  if (presenting) return
  const url = new URL(location.href)
  url.searchParams.set('presenter', '')
  // Find the speaker window by name first: opening its URL again would reload it and reset the time.
  speakerWindow = open('', `lintje-slides ${location.pathname}`, 'popup,width=1280,height=800')
  if (!speakerWindow) {
    blockedDialog.open = true
    return
  }
  try {
    if (speakerWindow.location.href === 'about:blank') speakerWindow.location.href = url.href
  } catch {
    // An existing window over file:// is another origin; it is already the speaker's view.
  }
  speakerWindow.focus()
}

let speaker
if (presenting) {
  await import('/node_modules/lintje/dist-elements/tag/button.js')
  root.classList.add('slides-speaking')
  speaker = document.createElement('div')
  speaker.className = 'slides-presenter'
  speaker.innerHTML = `
    <div class="slides-presenter__bar">
      <div class="slides-presenter__deck">
        <h1 class="slides-presenter__title"></h1>
        <p class="slides-presenter__position" aria-live="polite"></p>
      </div>
      <div class="slides-presenter__times">
        <p class="slides-presenter__label slides-presenter__label--duration">
          Duur
          <button class="slides-presenter__reset" type="button" aria-label="Reset: de duur opnieuw laten beginnen">Reset</button>
        </p>
        <p class="slides-presenter__elapsed"></p>
        <p class="slides-presenter__label">Tijd</p>
        <p class="slides-presenter__clock"></p>
      </div>
      <div class="slides-presenter__controls">
        <lintje-button class="slides-presenter__previous" variant="secondary" icon="functioneel-delta-naar-links">Vorige</lintje-button>
        <lintje-button class="slides-presenter__forward" variant="primary" icon-right="functioneel-delta-naar-rechts">Volgende</lintje-button>
        <lintje-button class="slides-presenter__close" variant="secondary" icon="functioneel-kruis">Sluiten</lintje-button>
      </div>
    </div>
    <section class="slides-presenter__now" aria-label="Huidige dia">
      <p class="slides-presenter__label">Nu</p>
      <div class="slides-presenter__frame"></div>
    </section>
    <section class="slides-presenter__next" aria-label="Volgende dia">
      <div class="slides-presenter__frame"><p class="slides-presenter__end">Einde van de presentatie</p></div>
      <div class="slides-presenter__upcoming">
        <p class="slides-presenter__label">Volgende</p>
        <p class="slides-presenter__upcoming-title"></p>
      </div>
    </section>
    <section class="slides-presenter__notes" aria-label="Notities">
      <p class="slides-presenter__label">Notities</p>
      <div class="slides-presenter__text"></div>
    </section>`
  speaker.querySelector('.slides-presenter__title').textContent = deck
  document.body.prepend(speaker)
  // The view's own buttons page and close; the icons for the rest stand between them.
  speaker.querySelector('.slides-presenter__close').before(nav)
  speaker.querySelector('.slides-presenter__previous').addEventListener('click', () => go(current() - 1))
  speaker.querySelector('.slides-presenter__forward').addEventListener('click', forward)
  speaker.querySelector('.slides-presenter__close').addEventListener('click', () => {
    close()
    // A window the speaker opened by its address cannot close itself: it becomes the deck again.
    const url = new URL(location.href)
    url.searchParams.delete('presenter')
    setTimeout(() => location.replace(url), 150)
  })
  let start = Date.now()
  const clock = speaker.querySelector('.slides-presenter__clock')
  const elapsed = speaker.querySelector('.slides-presenter__elapsed')
  const tick = () => {
    const seconds = Math.floor((Date.now() - start) / 1000)
    const pad = (n) => String(n).padStart(2, '0')
    clock.textContent = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
    elapsed.textContent = `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
  }
  speaker.querySelector('.slides-presenter__reset').addEventListener('click', () => {
    start = Date.now()
    tick()
  })
  tick()
  setInterval(tick, 1000)
  new ResizeObserver(() => place()).observe(speaker)
  // A low, narrow window scrolls the stacked view, and the slides go along with their frames.
  speaker.addEventListener('scroll', () => place())
}

// Each slide stands at the top of its frame, scaled to fit it; the next one is a preview, out of
// reach.
function place() {
  if (overviewOpen()) return
  const [nowFrame, nextFrame] = speaker.querySelectorAll('.slides-presenter__frame')
  slides.forEach((slide, index) => {
    const frame = slide.classList.contains('is-current') ? nowFrame : slide.classList.contains('is-next') ? nextFrame : null
    slide.inert = frame === nextFrame
    if (!frame) return slide.style.removeProperty('transform')
    const box = frame.getBoundingClientRect()
    const factor = Math.min(box.width / width, box.height / height)
    const x = box.left + (box.width - width * factor) / 2
    const y = box.top
    slide.style.transform = `translate(${x}px, ${y}px) scale(${factor})`
  })
  // The slide stands over its frame but elsewhere in the page; a screen reader finds it in the frame.
  const now = slides.find((slide) => slide.classList.contains('is-current'))
  now.id ||= `slide-${slides.indexOf(now) + 1}`
  nowFrame.setAttribute('aria-owns', now.id)
  const nextTitle = slides.find((slide) => slide.classList.contains('is-next'))?.querySelector(':scope > h1')?.textContent.trim()
  nextFrame.closest('section').setAttribute('aria-label', nextTitle ? `Volgende dia: ${nextTitle}` : 'Volgende dia')
  speaker.querySelector('.slides-presenter__upcoming-title').textContent = nextTitle ?? ''
}

function speak(number) {
  const notes = slides[number - 1]?.querySelector(':scope > aside[data-notes]')
  const box = speaker.querySelector('.slides-presenter__text')
  if (notes?.textContent.trim()) box.replaceChildren(...notes.cloneNode(true).childNodes)
  else box.innerHTML = '<p class="slides-presenter__empty">Geen notities bij deze dia.</p>'
  speaker.querySelector('.slides-presenter__end').hidden = number < slides.length
  speaker.querySelector('.slides-presenter__upcoming').hidden = number === slides.length
  speaker.querySelector('.slides-presenter__position').textContent = [`Dia ${number} van ${slides.length}`, chapters[number - 1]].filter(Boolean).join(' · ')
  speaker.querySelector('.slides-presenter__previous').disabled = number === 1
  speaker.querySelector('.slides-presenter__forward').disabled = number === slides.length
  place()
}

function fullscreenChanged() {
  const on = Boolean(document.fullscreenElement)
  fullscreenButton.icon = on ? 'multimedia-player-full-screen-uitgaan' : 'multimedia-player-full-screen'
  fullscreenButton.label = on ? 'Volledig scherm verlaten' : 'Volledig scherm'
}

// The overview lays every slide out small, in a grid: pick one to go there. The slides are the
// same elements, zoomed, so a chart or a photo looks as it does on the slide.
function overviewOpen() {
  return root.classList.contains('slides-overview')
}

function overviewSize() {
  const columns = innerWidth >= 1100 ? 4 : innerWidth >= 700 ? 3 : 2
  const room = root.clientWidth - 2 * 40 - (columns - 1) * 32
  root.style.setProperty('--slide-overview-columns', String(columns))
  root.style.setProperty('--slide-overview-zoom', String(room / columns / width))
  return columns
}

function overview(open = !overviewOpen()) {
  const onTile = slides.includes(document.activeElement)
  root.classList.toggle('slides-overview', open)
  // In the speaker's view the overview takes the window, with the controls at the bottom as usual.
  if (presenting) {
    speaker.hidden = open
    if (open) document.body.append(nav)
    else speaker.querySelector('.slides-presenter__close').before(nav)
    for (const slide of slides) {
      slide.inert = false
      slide.style.removeProperty('transform')
    }
    for (const frame of speaker.querySelectorAll('.slides-presenter__frame')) frame.removeAttribute('aria-owns')
  }
  overviewButton.icon = open ? 'functioneel-kruis' : 'functioneel-tegelweergave'
  overviewButton.label = open ? 'Overzicht sluiten' : "Alle dia's"
  slides.forEach((slide, index) => {
    const title = slide.querySelector(':scope > h1')?.textContent.trim()
    for (const child of slide.children) child.inert = open
    if (open) {
      slide.tabIndex = 0
      slide.setAttribute('role', 'button')
      slide.setAttribute('aria-label', `Dia ${index + 1}${title ? `: ${title}` : ''}`)
      if (index === current() - 1) slide.setAttribute('aria-current', 'true')
    } else {
      for (const name of ['tabindex', 'role', 'aria-label', 'aria-current']) slide.removeAttribute(name)
    }
  })
  if (open) {
    overviewSize()
    wake()
    const slide = slides[current() - 1]
    slide.focus({ preventScroll: true })
    slide.scrollIntoView({ block: 'center' })
  } else {
    scrollTo(0, 0)
    if (presenting) {
      place()
      // The focused slide is no longer a button and the controls moved back into the bar.
      // lintje-icon-button does not pass focus() on to its button.
      overviewButton.shadowRoot?.querySelector('button')?.focus()
    } else if (onTile) {
      // The focus stays where you are: on the slide, whose keys page on; a chosen slide takes it over
      // once it shows. Closed with the button, it stays on the button.
      focusSlide(slides[current() - 1])
    }
  }
}

function choose(slide) {
  overview(false)
  go(slides.indexOf(slide) + 1)
}

for (const slide of slides) {
  slide.addEventListener('click', () => overviewOpen() && choose(slide))
}

// Only a change tells the other window: a window that just loaded must not pull the others back.
// Back to an entry with another query fires popstate, and not always hashchange.
function moved() {
  keepMode()
  const entering = current() === arriving
  arriving = null
  if (current() === shown) return
  show(current(), { entering })
  if (following === current()) following = null
  else tell({ forward: entering })
}
addEventListener('hashchange', moved)
addEventListener('popstate', moved)
addEventListener('resize', () => {
  scale()
  if (overviewOpen()) overviewSize()
})
addEventListener('fullscreenchange', fullscreenChanged)
overviewButton.addEventListener('click', () => overview())
modeButton.addEventListener('click', () => mode())
modeButton.pressed = root.dataset.mode === 'dark'
previous.addEventListener('click', () => go(current() - 1))
next.addEventListener('click', forward)
fullscreenButton.addEventListener('click', fullscreen)
fullscreenButton.hidden = !document.fullscreenEnabled
speakerButton.addEventListener('click', openSpeaker)
helpButton.addEventListener('click', help)

// The one-character keys, in the overview as well; the reader can switch them off.
const characters = {
  f: fullscreen,
  o: () => overview(),
  d: () => mode(),
  s: openSpeaker,
  '?': help,
}

addEventListener('keydown', (event) => {
  // A key a Lintje element already handled (a chart's marks) or one typed into a field stays there.
  const target = event.composedPath()[0]
  const typing = target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  // The dialog has already closed itself on Escape by now, so the key must not reach the overview too.
  const dialogs = [helpDialog, blockedDialog]
  const inDialog = dialogs.some((dialog) => dialog.open || event.composedPath().includes(dialog))
  if (event.defaultPrevented || typing || event.metaKey || event.ctrlKey || event.altKey || inDialog) return
  // Space and Enter on a focused button press that button.
  if ((event.key === ' ' || event.key === 'Enter') && target instanceof HTMLButtonElement) return
  // A letter counts in either case, so Shift and Caps Lock do not get in the way.
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  if (Object.hasOwn(characters, key)) {
    if (!characterKeys()) return
    event.preventDefault()
    characters[key]()
    rest()
    return
  }
  if (overviewOpen()) return overviewKey(event)
  const keys = {
    ArrowRight: forward,
    ArrowDown: forward,
    PageDown: forward,
    ' ': () => (event.shiftKey ? go(current() - 1) : forward()),
    ArrowLeft: () => go(current() - 1),
    ArrowUp: () => go(current() - 1),
    PageUp: () => go(current() - 1),
    Home: () => go(1),
    End: () => go(slides.length),
  }
  const action = keys[event.key]
  if (!action) return
  event.preventDefault()
  action()
  // Presenting with the keys or a clicker: the controls step aside at once.
  rest()
})

// In the overview the keys move between the slides and Enter goes to one, while a slide has the
// focus; Escape goes back from anywhere.
function overviewKey(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    return overview(false)
  }
  const index = slides.indexOf(document.activeElement)
  if (index === -1) return
  const columns = overviewSize()
  const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }
  let target
  if (event.key in moves) target = index + moves[event.key]
  else if (event.key === 'Home') target = 0
  else if (event.key === 'End') target = slides.length - 1
  else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    return choose(slides[index])
  } else return
  event.preventDefault()
  const slide = slides[Math.min(Math.max(target, 0), slides.length - 1)]
  slide.focus({ preventScroll: true })
  slide.scrollIntoView({ block: 'nearest' })
}

// The controls show when the mouse moves, and go after a short rest, also right after the deck
// opens.
let idle
function rest() {
  clearTimeout(idle)
  nav.classList.add('is-idle')
}
function wake() {
  nav.classList.remove('is-idle')
  clearTimeout(idle)
  idle = setTimeout(rest, 2500)
}
addEventListener('pointermove', wake)
// A tap moves no mouse, so on a touch screen it brings the controls back too.
addEventListener('pointerdown', (event) => event.pointerType !== 'mouse' && wake())

build()
scale()
show(current())
wake()

// The check runs once the fonts and photos are in, since both change what fits.
await Promise.all([document.fonts.ready, ...[...document.images].map((img) => img.decode().catch(() => {}))])
await measureCharts()
const findings = check()
for (const { slide, layout, message } of findings) console.warn(`Dia ${slide} (${layout}): ${message}`)
if (params.has('check')) showFindings(findings)
window.slidesCheck = () => check().map(({ slide, layout, message }) => ({ slide, layout, message }))
document.documentElement.dataset.slidesReady = ''
