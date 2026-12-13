// The bundle of the example deck, opened from the disk as whoever gets the file opens it: without a
// server and without a network, in Chromium and, with LINTJE_SLIDES_BROWSER=webkit, in Safari's engine.
import assert from 'node:assert/strict'
import { cp } from 'node:fs/promises'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { pathToFileURL } from 'node:url'
import { browserType, project, repo, run } from './helpers.mjs'

// The example holds every layout, the photos and a chart: the most a bundle has to carry.
describe('the bundle of the example deck', () => {
  let folder, browser, page, href
  const outside = []

  before(async () => {
    folder = await project({})
    await cp(join(repo, 'examples'), folder.dir, { recursive: true })
    const { code, stdout } = await run(folder.dir, 'bundle', 'begrijpelijke-brieven.html')
    assert.deepEqual([code, stdout], [0, 'out/begrijpelijke-brieven.html\n'])
    browser = await browserType.launch()
    const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
    page = await context.newPage()
    href = pathToFileURL(join(folder.dir, 'out/begrijpelijke-brieven.html')).href
    page.on('request', (request) => /^(data|blob):/.test(request.url()) || request.url().split('?')[0] === href || outside.push(request.url()))
    await page.goto(href)
    await page.waitForSelector('html[data-slides-ready]', { state: 'attached', timeout: 15000 })
  })
  after(async () => {
    await browser?.close()
    await folder.remove()
  })

  it('opens from the disk, without a server or a network', () => {
    assert.deepEqual(outside, [])
  })

  it('is the same deck, with nothing the check finds', async () => {
    assert.equal(await page.locator('.slide').count(), 33)
    assert.deepEqual(await page.evaluate(() => window.slidesCheck()), [])
  })

  it('shows its photos', async () => {
    const photos = await page.locator('img').evaluateAll((images) => images.map((img) => img.complete && img.naturalWidth > 0))
    assert.equal(photos.length > 0 && photos.every(Boolean), true)
  })

  it('draws its chart', async () => {
    const drawn = await page.locator('lintje-chart').evaluateAll((charts) => charts.map((chart) => Boolean(chart.shadowRoot?.querySelector('svg'))))
    assert.deepEqual(drawn, [true])
  })

  const svg = (host) => Boolean(host.shadowRoot?.querySelector('svg') ?? [...(host.shadowRoot?.querySelectorAll('*') ?? [])].some((child) => child.shadowRoot?.querySelector('svg')))

  it('draws its icons and emblems', async () => {
    await page.waitForFunction(`(${svg})(document.querySelector('.slides-nav__next'))`)
    await page.waitForFunction(`(${svg})(document.querySelector('.slide__logo'))`)
  })

  // ?theme= shows another emblem than the deck loaded when it was bundled.
  it('draws the emblem of every theme', async () => {
    const themed = await page.context().newPage()
    await themed.goto(`${href}?theme=defensie`)
    await themed.waitForSelector('html[data-slides-ready]', { state: 'attached' })
    await themed.waitForFunction(`(${svg})(document.querySelector('.slide__logo'))`)
    assert.equal(await themed.locator('.slide__logo').first().getAttribute('name'), 'embleem-defensie')
    await themed.close()
  })

  // Over file:// Safari hands a BroadcastChannel message to no other window: there only
  // postMessage between the deck and its speaker's view keeps them in step. Without a channel at
  // all, every engine depends on postMessage alone.
  for (const [what, channel] of [['', true], [', also without a BroadcastChannel', false]]) {
    it(`keeps the speaker's view in step in both directions${what}`, async () => {
      const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
      if (!channel) await context.addInitScript(() => delete window.BroadcastChannel)
      const deck = await context.newPage()
      deck.setDefaultTimeout(5000)
      await deck.goto(href)
      await deck.waitForSelector('html[data-slides-ready]', { state: 'attached' })
      const [speaker] = await Promise.all([deck.waitForEvent('popup'), deck.keyboard.press('s')])
      speaker.setDefaultTimeout(5000)
      await speaker.waitForSelector('html[data-slides-ready]', { state: 'attached' })
      const shows = (page, n) => page.waitForFunction((n) => document.querySelectorAll('.slide')[n - 1].classList.contains('is-current'), n)
      await deck.keyboard.press('ArrowRight')
      await shows(speaker, 2)
      await speaker.keyboard.press('ArrowRight')
      await shows(deck, 3)
      await speaker.keyboard.press('d')
      await deck.waitForFunction(() => document.documentElement.dataset.mode === 'dark')
      await context.close()
    })
  }

  it('steps with the keys', async () => {
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => document.querySelectorAll('.slide')[1].classList.contains('is-current'))
  })
})
