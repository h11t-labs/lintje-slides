// What a layout has to have besides its entry in src/layouts.js: its look, its slide in the example
// deck and its row in the catalogue of the skill.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, describe, it } from 'node:test'
import { LAYOUTS } from '../src/layouts.js'
import { stage } from './helpers.mjs'

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const names = Object.keys(LAYOUTS)
const KINDS = ['text', 'label', 'photo', 'photos', 'chart', 'table']

describe('every layout', () => {
  it('has fields of a kind the check knows, with the limits of that kind', () => {
    for (const [name, layout] of Object.entries(LAYOUTS)) {
      for (const [field, spec] of Object.entries(layout.fields)) {
        const where = `${name}, ${field}`
        assert.ok(KINDS.includes(spec.kind), where)
        assert.equal(Number.isInteger(spec.count), spec.kind === 'photos', where)
        if (spec.items) assert.ok(spec.items.length === 2 && spec.items[0] <= spec.items[1], where)
      }
    }
  })

  it('has its look in slides.css', async () => {
    const css = await read('src/slides.css')
    const grounds = [...css.matchAll(/\[data-layout\^='([a-z-]+)'\]/g)].map(([, ground]) => ground)
    const missing = names.filter((name) => !css.includes(`[data-layout='${name}']`) && !grounds.some((ground) => name.startsWith(ground)))
    assert.deepEqual(missing, [])
  })

  it('stands once in the example deck, which has no other', async () => {
    const example = await read('examples/begrijpelijke-brieven.html')
    const used = [...example.matchAll(/<section class="slide" data-layout="([^"]*)"/g)].map(([, name]) => name)
    assert.deepEqual(used.toSorted(), names.toSorted())
  })

  it('has its row in the catalogue of the skill', async () => {
    const catalogue = await read('skills/lintje-slides/layouts.md')
    const rows = [...catalogue.matchAll(/^\| `([a-z-]+)` \|/gm)].map(([, name]) => name)
    assert.deepEqual(rows, names)
  })
})

// A limit in layouts.js is a promise: the example deck, with the title and every field grown to its
// limit in words of its own, still fits, in the new style and the classic one. Headings and figures
// keep their length, as in a real deck, and the words go round in two orders, so that a fit is not
// one lucky choice of words.
describe('every layout at its limits', () => {
  let theatre
  before(async () => (theatre = await stage()))
  after(() => theatre.close())

  it('passes the check', { timeout: 60000 }, async () => {
    const page = await theatre.browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
    await page.goto(`${theatre.origin}/node_modules/@lintje/slides/examples/begrijpelijke-brieven.html`)
    await page.waitForSelector('html[data-slides-ready]', { state: 'attached' })
    const findings = []
    for (const style of ['new', 'classic']) {
      if (style === 'classic') await page.evaluate(() => document.documentElement.removeAttribute('data-style-version'))
      findings.push(...(await page.evaluate(atLimits)).map((finding) => `${style}, ${finding}`))
    }
    assert.deepEqual(findings, [])
  })
})

/** In the page: the findings of each slide with its title and fields grown to their limits. */
async function atLimits() {
  const { LAYOUTS } = await import('/node_modules/@lintje/slides/src/layouts.js')
  const isWord = (piece) => /[\p{L}\p{N}]/u.test(piece)
  const texts = (element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const nodes = []
    while (walker.nextNode()) nodes.push(walker.currentNode)
    return nodes
  }
  const count = (nodes) => nodes.reduce((sum, node) => sum + node.data.split(/\s+/).filter(isWord).length, 0)
  const grow = (element, limit, turn) => {
    const all = texts(element)
    const prose = all.filter((node) => node.data.split(/\s+/).some(isWord) && !node.parentElement.closest('strong, h3, h4'))
    const pool = prose.map((node) => node.data.split(/\s+/).filter(isWord))
    // Each text goes through its own words, from its start or from further on.
    const used = prose.map(() => 2 * turn)
    for (let step = 0; prose.length && count(all) < limit; step++) {
      const at = step % prose.length
      prose[at].data = `${prose[at].data.trimEnd()} ${pool[at][used[at]++ % pool[at].length]}`
    }
  }
  const found = []
  for (const [index, slide] of document.querySelectorAll('.slide').entries()) {
    const layout = LAYOUTS[slide.dataset.layout]
    const nodes = texts(slide)
    const own = nodes.map((node) => node.data)
    for (const turn of [0, 1]) {
      const title = slide.querySelector(':scope > h1')
      if (title) grow(title, layout.titleWords ?? 16, turn)
      for (const [field, spec] of Object.entries(layout.fields)) {
        const element = slide.querySelector(`:scope > [data-field="${field}"]`)
        if (element && spec.words) grow(element, spec.words, turn)
      }
      for (const { slide: number, layout: name, message } of window.slidesCheck()) {
        if (number === index + 1) found.push(`${name}: ${message}`)
      }
      nodes.forEach((node, at) => (node.data = own[at]))
    }
  }
  return [...new Set(found)]
}
