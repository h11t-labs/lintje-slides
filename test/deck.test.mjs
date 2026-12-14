// The deck in the browser: what it builds around a slide, the keys and buttons, the overview and
// the speaker's view in a second window.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, describe, it } from 'node:test'
import { LAYOUTS } from '../src/layouts.js'
import { PHOTO, deck, engine, slide, stage } from './helpers.mjs'

const list = '<p data-field="intro">Een zin.</p><ul data-field="points"><li>Een</li><li>Twee</li><li>Drie</li></ul>'
const SLIDES = [
  slide(
    'photo-title',
    `<img data-field="photo" src="${PHOTO}" alt="Een foto" data-focus="30 40" /><h1>Een</h1><p data-field="subtitle">Een ondertitel</p>`,
  ),
  slide('band-list', `<h1>Twee</h1>${list}<aside data-notes><p>Zeg dit <strong>eerst</strong>.</p></aside>`, 'data-chapter="Begin"'),
  slide('band-list', `<h1>Drie</h1>${list}`),
  slide(
    'band-table',
    `<h1>Vier</h1><div data-field="table"><table><caption>Een tabel</caption>
      <thead><tr><th scope="col">Brief</th><th scope="col">Per jaar</th><th scope="col">Start</th></tr></thead>
      <tbody><tr><th scope="row">Herinnering</th><td>1.200.000</td><td>jan 2027</td></tr>
      <tr><th scope="row">Beschikking</th><td>−12,5%</td><td>mrt 2027</td></tr></tbody></table></div>`,
    'data-chapter=""',
  ),
  slide('band-list', `<h1>Vijf</h1>${list}`),
]
const DECK = deck(SLIDES, { body: 'data-date="1 januari 2027"' })

describe('a deck', () => {
  let theatre
  before(async () => (theatre = await stage()))
  after(() => theatre.close())

  /** Waits until this slide is the one shown: a step goes by the URL, which tells the page a moment later. */
  const shows = (page, number) =>
    page.waitForFunction((n) => [...document.querySelectorAll('.slide')].findIndex((slide) => slide.classList.contains('is-current')) === n - 1, number)
  const count = (page) => page.locator('.slides-nav__count').textContent()
  /** The titles of the slides that start a build from now on, however short it is: a function that reads them. */
  const watchBuilds = async (page) => {
    await page.evaluate(() => {
      window.builds = []
      new MutationObserver((changes) => {
        // Each change has the class before it; the next one, or the class now, is the class after it.
        changes.forEach(({ target, oldValue }, index) => {
          const after = changes.slice(index + 1).find((change) => change.target === target)?.oldValue ?? target.className
          const has = (value) => value?.split(' ').includes('is-entering')
          if (!has(oldValue) && has(after)) window.builds.push(target.querySelector('h1').textContent)
        })
      }).observe(document.body, { subtree: true, attributeFilter: ['class'], attributeOldValue: true })
    })
    return () => page.evaluate(() => window.builds)
  }
  const disabled = (page, name) => page.locator(`.slides-nav__${name}`).evaluate((button) => button.disabled)

  describe('builds around a slide', () => {
    let page
    before(async () => (page = await theatre.open(DECK)))

    it('the footer: the deck and the chapter, the date and the number', async () => {
      const footers = await page.locator('.slide').evaluateAll((slides) =>
        slides.map((slide) => [...(slide.querySelector('.slide__footer')?.children ?? [])].map((part) => part.textContent)),
      )
      assert.deepEqual(footers, [
        [],
        ['Proefdeck · Begin', '1 januari 2027 · 2'],
        ['Proefdeck · Begin', '1 januari 2027 · 3'],
        ['Proefdeck', '1 januari 2027 · 4'],
        ['Proefdeck', '1 januari 2027 · 5'],
      ])
    })

    it('the emblem of the theme, where the layout has one', async () => {
      const logos = await page.locator('.slide__logo').evaluateAll((logos) =>
        logos.map((logo) => [logo.closest('.slide').dataset.layout, logo.getAttribute('name'), logo.getAttribute('alt')]),
      )
      assert.deepEqual(logos, [['photo-title', 'embleem-rijksoverheid', 'Rijksoverheid']])
    })

    it('the focus of a photo', async () => {
      assert.equal(await page.locator('img[data-focus]').evaluate((img) => img.style.objectPosition), '30% 40%')
    })

    it('a column of figures, marked to align right', async () => {
      const marked = await page.locator('tr').evaluateAll((rows) => rows.map((row) => [...row.cells].map((cell) => cell.hasAttribute('data-numeric'))))
      assert.deepEqual(marked, [
        [false, true, false],
        [false, true, false],
        [false, true, false],
      ])
    })
  })

  // A slide has no room for them, so the JSON need not say so.
  it('draws a chart without its buttons to enlarge and download', async () => {
    const json = '{ "description": "Een grafiek", "chart": { "kind": "bar", "labels": ["A"], "values": [1], "color": "sky-blue" } }'
    const page = await theatre.open(deck([slide('band-chart', `<div data-field="chart"><lintje-chart><script type="application/json">${json}</script></lintje-chart></div>`)]))
    assert.deepEqual(await page.locator('lintje-chart').evaluate((chart) => [chart.data.expandable, chart.data.download]), [false, false])
  })

  describe('takes from its page and its URL', () => {
    it('the emblem and the organisation of the body', async () => {
      const page = await theatre.open(deck(SLIDES, { body: 'data-emblem="embleem-eigen" data-organisation="Een organisatie"' }))
      const logo = page.locator('.slide__logo')
      assert.deepEqual([await logo.getAttribute('name'), await logo.getAttribute('alt')], ['embleem-eigen', 'Een organisatie'])
    })

    it('the theme and the mode', async () => {
      const page = await theatre.open(DECK, { query: '?theme=defensie&mode=dark' })
      const { theme, mode } = await page.evaluate(() => ({ ...document.documentElement.dataset }))
      assert.deepEqual([theme, mode], ['defensie', 'dark'])
      const logo = page.locator('.slide__logo')
      assert.deepEqual([await logo.getAttribute('name'), await logo.getAttribute('alt')], ['embleem-defensie', 'Ministerie van Defensie'])
      assert.equal(await page.locator('.slides-nav__mode').evaluate((button) => button.pressed), true)
    })

    it('light from the URL on a dark deck', async () => {
      const page = await theatre.open(DECK.replace('data-mode="light"', 'data-mode="dark"'), { query: '?mode=light' })
      assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), 'light')
    })

    it('the focus of a photo with only its place from the left', async () => {
      const page = await theatre.open(deck([slide('photo-panel', `<img data-field="photo" src="${PHOTO}" alt="Een foto" data-focus="20" />`)]))
      assert.equal(await page.locator('img[data-focus]').evaluate((img) => img.style.objectPosition), '20% 50%')
    })

    it('no step from a key typed in a field', async () => {
      const page = await theatre.open(DECK)
      await page.evaluate(() => document.body.append(Object.assign(document.createElement('input'), { className: 'proef' })))
      await page.locator('input.proef').focus()
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Space')
      // A step moves the URL at once.
      await page.waitForTimeout(100)
      assert.equal(new URL(page.url()).hash, '')
      assert.equal(await count(page), '1 / 5')
      assert.equal(await page.locator('input.proef').inputValue(), ' ')
    })

    it('no theme from the URL that does not exist', async () => {
      const page = await theatre.open(DECK, { query: '?theme=politie' })
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'rijksoverheid')
      assert.equal(await page.locator('.slide__logo').getAttribute('name'), 'embleem-rijksoverheid')
    })

    it('the slide', async () => {
      const page = await theatre.open(DECK, { hash: '#3' })
      await shows(page, 3)
      assert.equal(await count(page), '3 / 5')
      assert.equal(await page.title(), 'Drie (3/5)')
    })

    it('the last slide for a number past it', async () => {
      const page = await theatre.open(DECK, { hash: '#99' })
      await shows(page, 5)
    })
  })

  describe('steps', () => {
    it('opens on the first slide, with no way back', async () => {
      const page = await theatre.open(DECK)
      await shows(page, 1)
      assert.equal(await count(page), '1 / 5')
      assert.equal(await page.title(), 'Een (1/5)')
      assert.deepEqual([await disabled(page, 'previous'), await disabled(page, 'next')], [true, false])
    })

    it('with the keys', async () => {
      const page = await theatre.open(DECK)
      const steps = [
        ['ArrowRight', 2], ['ArrowDown', 3], ['PageDown', 4], ['Space', 5], ['Space', 5],
        ['ArrowLeft', 4], ['ArrowUp', 3], ['PageUp', 2], ['Shift+Space', 1], ['ArrowLeft', 1],
        ['End', 5], ['Home', 1],
      ] // prettier-ignore
      let from = 1
      for (const [key, number] of steps) {
        await page.keyboard.press(key)
        await shows(page, number)
        if (number !== from) assert.equal(new URL(page.url()).hash, `#${number}`, key)
        from = number
      }
    })

    it('with the buttons, until the last slide', async () => {
      const page = await theatre.open(DECK, { hash: '#4' })
      await page.locator('.slides-nav__next').click()
      await shows(page, 5)
      assert.deepEqual([await disabled(page, 'previous'), await disabled(page, 'next')], [false, true])
      await page.locator('.slides-nav__previous').click()
      await shows(page, 4)
    })

    it('building the slide up only one step forward, and showing it whole otherwise', async () => {
      const context = await theatre.browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' })
      const page = await theatre.open(DECK, { context })
      const built = await watchBuilds(page)
      const moves = [['ArrowRight', 2], ['Space', 3], ['ArrowLeft', 2], ['End', 5], ['Home', 1], ['PageDown', 2], ['Shift+Space', 1]]
      for (const [key, number] of moves) {
        await page.keyboard.press(key)
        await shows(page, number)
      }
      // From the overview, also to the slide right after, and with a link.
      await page.keyboard.press('o')
      await page.locator('.slide').nth(1).click()
      await shows(page, 2)
      await page.evaluate(() => (location.hash = '#4'))
      await shows(page, 4)
      await page.locator('.slides-nav__next').click()
      await shows(page, 5)
      assert.deepEqual(await built(), ['Twee', 'Drie', 'Twee', 'Vijf'])
      // A build that the overview breaks off stands whole when it closes.
      await page.keyboard.press('o')
      await page.waitForFunction(() => !document.querySelector('.slide.is-entering'))
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.slide.is-current').evaluate((slide) => slide.getAnimations({ subtree: true }).length), 0)
      // And the build is what the class starts.
      const plays = await page.locator('.slide.is-current').evaluate((slide) => {
        slide.classList.add('is-entering')
        return slide.getAnimations({ subtree: true }).length > 0
      })
      assert.equal(plays, true)
      await context.close()
    })

    it('not with a key that belongs to a shortcut of the browser', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('Control+ArrowRight')
      await page.keyboard.press('ArrowRight')
      await shows(page, 2)
    })
  })

  describe('switches', () => {
    it('between light and dark, and keeps it in the URL', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('d')
      assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), 'dark')
      assert.equal(new URL(page.url()).searchParams.get('mode'), 'dark')
      await page.locator('.slides-nav__mode').click()
      assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), 'light')
      assert.equal(new URL(page.url()).searchParams.get('mode'), 'light')
    })

    // Over the overview: Escape closes the window, and only the window.
    it('the shortcuts on, and keeps the keys from the deck while they show', async () => {
      const page = await theatre.open(DECK)
      const open = () => page.locator('lintje-dialog[heading="Sneltoetsen"]').evaluate((dialog) => dialog.open)
      await page.keyboard.press('o')
      await page.keyboard.press('?')
      assert.equal(await open(), true)
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('lintje-dialog[heading="Sneltoetsen"]').open)
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('slides-overview')), true)
      await shows(page, 1)
    })
  })

  describe('lays its slides out in the overview', () => {
    const open = (page) => page.evaluate(() => document.documentElement.classList.contains('slides-overview'))
    const focused = (page) => page.evaluate(() => [...document.querySelectorAll('.slide')].indexOf(document.activeElement) + 1)

    it('as buttons that say their slide, the current one focused', async () => {
      const page = await theatre.open(DECK, { hash: '#2' })
      await page.keyboard.press('o')
      assert.equal(await open(page), true)
      assert.equal(await focused(page), 2)
      const labels = await page.locator('.slide').evaluateAll((slides) => slides.map((slide) => `${slide.getAttribute('role')} ${slide.getAttribute('aria-label')}`))
      assert.deepEqual(labels, ['button Dia 1: Een', 'button Dia 2: Twee', 'button Dia 3: Drie', 'button Dia 4: Vier', 'button Dia 5: Vijf'])
    })

    it('where the keys move and Enter goes to a slide', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('o')
      for (const [key, number] of [['ArrowRight', 2], ['ArrowDown', 5], ['ArrowLeft', 4], ['Home', 1], ['End', 5], ['ArrowUp', 1], ['ArrowRight', 2], ['ArrowRight', 3]]) { // prettier-ignore
        await page.keyboard.press(key)
        assert.equal(await focused(page), number, key)
      }
      await page.keyboard.press('Enter')
      await shows(page, 3)
      assert.equal(await open(page), false)
      assert.equal(await page.locator('.slide[role], .slide[aria-label], .slide[aria-current]').count(), 0)
      // The focus stays with the slide you chose, which holds it only while it has it.
      await page.waitForFunction(() => document.activeElement === document.querySelectorAll('.slide')[2])
      assert.deepEqual(await page.locator('.slide[tabindex]').evaluateAll((slides) => slides.map((slide) => [slide.querySelector('h1').textContent, slide.getAttribute('tabindex')])), [['Drie', '-1']])
    })

    it('where a click goes to a slide', async () => {
      const page = await theatre.open(DECK)
      await page.locator('.slides-nav__overview').click()
      await page.locator('.slide').nth(3).click()
      await shows(page, 4)
      assert.equal(await open(page), false)
    })

    it('and Escape goes back to the slide it came from', async () => {
      const page = await theatre.open(DECK, { hash: '#2' })
      await page.keyboard.press('o')
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Escape')
      assert.equal(await open(page), false)
      await shows(page, 2)
    })
  })

  describe('keeps the keyboard where you are', () => {
    const open = (page) => page.evaluate(() => document.documentElement.classList.contains('slides-overview'))
    const mode = (page) => page.evaluate(() => document.documentElement.dataset.mode)
    /** Focuses a button of the bar: lintje-icon-button does not pass focus() on. */
    const focusButton = (page, name) => page.locator(`.slides-nav__${name}`).evaluate((host) => host.shadowRoot.querySelector('button').focus())
    const active = (page) => page.evaluate(() => document.activeElement.querySelector?.(':scope > h1')?.textContent ?? document.activeElement.tagName)

    it('Enter on a button of the bar presses it, also in the overview', async () => {
      const page = await theatre.open(DECK, { hash: '#4' })
      await page.keyboard.press('o')
      await focusButton(page, 'mode')
      await page.keyboard.press('Enter')
      assert.equal(await mode(page), 'dark')
      assert.equal(await open(page), true)
      await focusButton(page, 'overview')
      await page.keyboard.press('Enter')
      assert.equal(await open(page), false)
      await shows(page, 4)
      // The focus stays on the button you pressed.
      assert.equal(await page.evaluate(() => document.activeElement.classList.contains('slides-nav__overview')), true)
    })

    it('a letter with Shift or Caps Lock is the same key', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('Shift+D')
      assert.equal(await mode(page), 'dark')
      await page.keyboard.press('Shift+O')
      assert.equal(await open(page), true)
      await page.keyboard.press('Shift+O')
      assert.equal(await open(page), false)
    })

    it('D works in the overview too', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('o')
      await page.keyboard.press('d')
      assert.equal(await mode(page), 'dark')
      assert.equal(await open(page), true)
    })

    it('Escape in the overview leaves the focus on the slide you were on, with its title in the status', async () => {
      const page = await theatre.open(DECK, { hash: '#2' })
      await page.keyboard.press('o')
      assert.equal(await page.locator('.slide[aria-current="true"]').evaluate((slide) => slide.querySelector('h1').textContent), 'Twee')
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Escape')
      assert.equal(await active(page), 'Twee')
      assert.equal(await page.locator('.slide[aria-current]').count(), 0)
      await page.keyboard.press('Space')
      await shows(page, 3)
      assert.equal(await active(page), 'Drie')
      assert.equal(await page.locator('.slides-status').textContent(), 'Dia 3 van 5: Drie')
      assert.equal(await page.locator('.slides-status').getAttribute('aria-live'), 'polite')
      assert.equal(await page.locator('.slides-nav__count').getAttribute('aria-live'), null)
    })

    it('an arrow in a slide takes the focus along to the next one', async () => {
      const linked = deck([slide('band-list', '<p data-field="intro">Een <a href="#2">link</a>.</p><ul data-field="points"><li>Een</li><li>Twee</li><li>Drie</li></ul>'), ...SLIDES.slice(1)])
      const page = await theatre.open(linked)
      await page.locator('.slide a').focus()
      await page.keyboard.press('ArrowRight')
      await shows(page, 2)
      assert.equal(await active(page), 'Twee')
    })
  })

  describe('lets the reader switch the one-character keys off', () => {
    let context
    before(async () => {
      context = await theatre.browser.newContext()
      await context.addInitScript(() => localStorage.setItem('lintje-character-keys', 'off'))
    })
    after(() => context.close())

    it('as in Lintje: then the letters do nothing, and the rest works as before', async () => {
      const page = await theatre.open(DECK, { context })
      for (const key of ['o', 'd', '?']) await page.keyboard.press(key)
      assert.deepEqual(
        await page.evaluate(() => [document.documentElement.classList.contains('slides-overview'), document.documentElement.dataset.mode]),
        [false, 'light'],
      )
      await page.keyboard.press('Space')
      await shows(page, 2)
      await page.keyboard.press('ArrowRight')
      await shows(page, 3)
    })

    it('with the switch in the window of the shortcuts', async () => {
      const page = await theatre.open(DECK, { context })
      await page.locator('.slides-nav__help').click()
      const toggle = page.locator('lintje-dialog[heading="Sneltoetsen"] lintje-toggle')
      assert.equal(await toggle.evaluate((element) => element.checked), false)
      await toggle.getByText('Sneltoetsen van één teken').click()
      assert.equal(await page.evaluate(() => localStorage.getItem('lintje-character-keys')), null)
      await page.keyboard.press('Escape')
      await page.keyboard.press('d')
      assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), 'dark')
    })
  })

  describe('keeps its controls usable', () => {
    const side = (page) => page.locator('.slides-nav').getAttribute('data-side')

    it('at the bottom in the footer band when the chosen side has no margin', async () => {
      const page = await theatre.open(DECK, { query: '?controls=top' })
      assert.equal(await side(page), 'bottom')
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.waitForFunction(() => document.querySelector('.slides-nav').dataset.side === 'top')
    })

    /** The gap between the bar and the current slide, in pixels, once the bar stands on this side. */
    const gap = async (page, side) => {
      await page.waitForFunction((side) => document.querySelector('.slides-nav').dataset.side === side, side)
      return page.evaluate((side) => {
        const nav = document.querySelector('.slides-nav').getBoundingClientRect()
        const slide = document.querySelector('.slide.is-current').getBoundingClientRect()
        return Math.round({ bottom: nav.top - slide.bottom, top: slide.top - nav.bottom, left: slide.left - nav.right, right: nav.left - slide.right }[side])
      }, side)
    }

    it('in the margin beside the slide when the screen has one, on the side the deck or the URL names', async () => {
      const tall = await theatre.open(DECK)
      const right = await theatre.open(deck(SLIDES, { body: 'data-controls="right"' }))
      const left = await theatre.open(deck(SLIDES, { body: 'data-controls="right"' }), { query: '?controls=left' })
      await tall.setViewportSize({ width: 1280, height: 900 })
      for (const page of [right, left]) await page.setViewportSize({ width: 1600, height: 720 })
      const gaps = [await gap(tall, 'bottom'), await gap(right, 'right'), await gap(left, 'left')]
      assert.ok(gaps.every((pixels) => pixels >= 0), String(gaps))
      assert.equal(await tall.evaluate(() => document.documentElement.style.getPropertyValue('--slides-nav-scale')), '1')
    })

    it('inside the footer band on a smaller screen', async () => {
      const page = await theatre.open(DECK, { hash: '#2' })
      await page.setViewportSize({ width: 1024, height: 576 })
      await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--slides-nav-scale') === '0.8')
      const { nav, footer } = await page.evaluate(() => ({
        nav: document.querySelector('.slides-nav').getBoundingClientRect().top,
        footer: document.querySelector('.slide.is-current .slide__footer').getBoundingClientRect().top,
      }))
      // The band starts 12 px above the footer's text, on the slide's scale of 0.8.
      assert.ok(nav >= footer - 12 * 0.8, `${nav} ${footer}`)
    })

    it('inside the window on the narrowest phone', async () => {
      const page = await theatre.open(DECK)
      await page.setViewportSize({ width: 320, height: 640 })
      const { left, right } = await page.locator('.slides-nav').evaluate((nav) => nav.getBoundingClientRect())
      assert.ok(left >= 0 && right <= 320, `${left} ${right}`)
    })

    it('out of sight after a key, and back when the mouse moves', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('ArrowRight')
      assert.equal(await page.locator('.slides-nav.is-idle').count(), 1)
      await page.mouse.move(200, 200)
      await page.mouse.move(300, 300)
      assert.equal(await page.locator('.slides-nav.is-idle').count(), 0)
    })

    it('with full screen on F and on its button', async () => {
      const context = await theatre.browser.newContext({ reducedMotion: 'reduce' })
      await context.addInitScript(() => {
        window.asked = 0
        Element.prototype.requestFullscreen = function () {
          window.asked++
          return Promise.resolve()
        }
      })
      const page = await theatre.open(DECK, { context })
      await page.keyboard.press('f')
      await page.locator('.slides-nav__fullscreen').click()
      assert.equal(await page.evaluate(() => window.asked), 2)
      await context.close()
    })

    it('back after a tap on a touch screen', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('ArrowRight')
      assert.equal(await page.locator('.slides-nav.is-idle').count(), 1)
      await page.evaluate(() => dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })))
      assert.equal(await page.locator('.slides-nav.is-idle').count(), 0)
    })

    // WebKit has no Permissions-Policy for full screen.
    it('without full screen in a frame that may not have it', { skip: engine === 'webkit' && 'WebKit kent fullscreen=() niet' }, async () => {
      const page = await theatre.browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.route(`${theatre.origin}/zonder-scherm.html`, (route) =>
        route.fulfill({ contentType: 'text/html; charset=utf-8', headers: { 'Permissions-Policy': 'fullscreen=()' }, body: DECK }),
      )
      await page.goto(`${theatre.origin}/zonder-scherm.html`)
      await page.waitForSelector('html[data-slides-ready]', { state: 'attached' })
      assert.equal(await page.locator('.slides-nav__fullscreen').isHidden(), true)
      await page.keyboard.press('f')
      await page.waitForTimeout(100)
      assert.deepEqual(errors, [])
      await page.close()
    })
  })

  describe('shows a photo that loads lazily', () => {
    it('and opens without waiting for it to come into view', async () => {
      const photo = `<img data-field="photo" src="/examples/photos/binnenhof.jpg" alt="Een foto" loading="lazy" /><p data-field="text">Een zin.</p>`
      const page = await theatre.open(deck([...SLIDES, slide('photo-panel', photo)]))
      assert.deepEqual(await page.evaluate(() => window.slidesCheck()), [])
    })
  })

  describe('keeps in step with another window', () => {
    /** A second page of the deck at the same address, with its own slides. */
    const second = async (context, path, html) => {
      const page = await context.newPage({ viewport: { width: 1280, height: 720 } })
      page.setDefaultTimeout(5000)
      await page.route(`${theatre.origin}${path}*`, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }))
      await page.goto(`${theatre.origin}${path}`)
      await page.waitForSelector('html[data-slides-ready]', { state: 'attached' })
      return page
    }

    it('that has fewer slides, without being pulled back to its last', async () => {
      const context = await theatre.browser.newContext({ reducedMotion: 'reduce' })
      const long = await second(context, '/samen.html', DECK)
      const short = await second(context, '/samen.html', deck(SLIDES.slice(0, 3)))
      await long.keyboard.press('End')
      await shows(short, 3)
      await long.waitForTimeout(300)
      await shows(long, 5)
      await context.close()
    })

    it('but not with a time far ahead, or from another origin', async () => {
      const context = await theatre.browser.newContext({ reducedMotion: 'reduce' })
      await context.route(`${theatre.origin}/ver.html*`, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: DECK }))
      const page = await second(context, '/ver.html', DECK)
      await page.evaluate(() => {
        const channel = new BroadcastChannel(`lintje-slides ${location.pathname}`)
        channel.postMessage({ lintjeSlides: 1, at: Date.now() + 3_600_000, slide: 4, dark: true })
        setTimeout(() => channel.postMessage({ lintjeSlides: 1, at: Date.now(), slide: 3, dark: false }), 100)
      })
      await shows(page, 3)

      // A page elsewhere that opens the deck neither hears it nor steers it.
      const stranger = await context.newPage()
      await stranger.goto(theatre.origin.replace('127.0.0.1', 'localhost'))
      await stranger.evaluate(() => {
        window.heard = []
        addEventListener('message', (event) => window.heard.push(event.data))
      })
      const [opened] = await Promise.all([context.waitForEvent('page'), stranger.evaluate((url) => (window.deck = open(url)), `${theatre.origin}/ver.html`)])
      await opened.waitForSelector('html[data-slides-ready]', { state: 'attached' })
      await stranger.evaluate(() => window.deck.postMessage({ lintjeSlides: 1, at: Date.now(), slide: 4, dark: true }, '*'))
      await opened.keyboard.press('ArrowRight')
      await shows(opened, 2)
      await opened.waitForTimeout(200)
      assert.equal(await opened.evaluate(() => document.documentElement.dataset.mode), 'light')
      assert.deepEqual(await stranger.evaluate(() => window.heard), [])
      await context.close()
    })
  })

  describe('keeps light or dark in the URL', () => {
    it('also after Back in the browser', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('ArrowRight')
      await shows(page, 2)
      await page.keyboard.press('d')
      await page.goBack()
      await shows(page, 1)
      assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), 'dark')
      assert.equal(new URL(page.url()).searchParams.get('mode'), 'dark')
    })
  })

  describe('on paper and in a contrast theme', () => {
    it('prints its planes and one slide per page, also from the overview', async () => {
      const page = await theatre.open(DECK)
      await page.keyboard.press('o')
      await page.emulateMedia({ media: 'print' })
      // The current tile is the focused one: both its line and its ring go.
      const printed = await page.evaluate(() => {
        const slide = document.querySelector('.slide.is-current:focus-visible')
        const style = getComputedStyle(slide)
        const hidden = (selector) => getComputedStyle(document.querySelector(selector)).display
        return [style.printColorAdjust, style.transform, style.boxShadow, style.outlineStyle, getComputedStyle(document.body).display, hidden('.slide__number'), hidden('.slides-status')]
      })
      assert.deepEqual(printed, ['exact', 'none', 'none', 'none', 'block', 'none', 'none'])
    })

    // The PDF of the command: the bar and the status do not come onto a page.
    it('leaves its controls out of the PDF', async () => {
      const page = await theatre.open(DECK)
      const shown = await page.evaluate(() => {
        document.documentElement.classList.add('slides-pdf')
        return ['.slides-nav', '.slides-status'].map((selector) => getComputedStyle(document.querySelector(selector)).display)
      })
      assert.deepEqual(shown, ['none', 'none'])
    })

    // Playwright emulates forced colours in Chromium only.
    it('marks the current slide in the overview and draws the kussentje in system colours', { skip: engine === 'webkit' && 'WebKit emuleert geen forced colors' }, async () => {
      const context = await theatre.browser.newContext({ forcedColors: 'active', reducedMotion: 'reduce' })
      const points = slide('band-list', '<p data-field="intro">Een zin.</p><div data-field="points"><ul><li>Een</li><li>Twee</li><li>Drie</li></ul></div>')
      const page = await theatre.open(deck([SLIDES[0], points, ...SLIDES.slice(2)]), { context, hash: '#2' })
      const point = await page.evaluate(() => {
        const style = getComputedStyle(document.querySelector('.slide.is-current [data-field="points"] li'), '::before')
        return [style.forcedColorAdjust, style.backgroundColor === style.color || style.backgroundColor !== 'rgba(0, 0, 0, 0)']
      })
      assert.deepEqual(point, ['none', true])
      await page.keyboard.press('o')
      await page.keyboard.press('ArrowRight')
      const marks = await page.evaluate(() =>
        [...document.querySelectorAll('.slide')].slice(0, 3).map((slide) => {
          const style = getComputedStyle(slide)
          return `${style.outlineStyle} ${Math.round(Number.parseFloat(style.outlineWidth) * Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--slide-overview-zoom')))}`
        }),
      )
      // Every tile has its edge, the current one a wide line, the focused one the ring.
      assert.deepEqual(marks, ['solid 1', 'solid 4', 'solid 2'])
      await context.close()
    })
  })

  // CI checks the examples in the new style, rijksoverheid, light and dark, at 1280 × 720. Each
  // other way they can be shown still fits, once.
  describe('fits the example decks', () => {
    const ways = [
      ['in the classic style', { classic: true }],
      ['in another theme, in dark', { query: '?theme=defensie&mode=dark' }],
      ['on a screen of 1920 × 1080', { viewport: { width: 1920, height: 1080 } }],
      ['on a phone', { viewport: { width: 390, height: 844 } }],
    ]
    for (const name of ['begrijpelijke-brieven', 'sneller-beslissen']) {
      for (const [way, { classic, query = '', viewport }] of ways) {
        it(`${name} ${way}`, async () => {
          let html = await readFile(new URL(`../examples/${name}.html`, import.meta.url), 'utf8')
          if (classic) html = html.replace(' data-style-version="new"', '')
          const context = await theatre.browser.newContext({ viewport: viewport ?? { width: 1280, height: 720 }, reducedMotion: 'reduce' })
          const page = await theatre.open(html, { context, query, path: `/examples/${name}-${ways.findIndex(([other]) => other === way)}.html` })
          const findings = await page.evaluate(() => window.slidesCheck())
          await context.close()
          assert.deepEqual(findings, [])
        })
      }
    }
  })

  // The slide is drawn at 1280 × 720 and scaled to the screen: a chart that measured its scaled box
  // would draw wider than its field and squeeze its text, as with Lintje 0.13.2 at 1920 × 1080.
  describe('draws a chart at the size of the slide', () => {
    const chart = { expandable: false, download: false, description: 'Twee staven', chart: { kind: 'bar', labels: ['A', 'B'], values: [1, 2], color: 'sky-blue' } }
    const CHART = deck([slide('band-chart', `<div data-field="chart"><lintje-chart><script type="application/json">${JSON.stringify(chart)}</script></lintje-chart></div><p data-field="source">Bron</p>`)])

    /** The width the chart drew for, and the width it has on the slide. */
    const widths = async (page) => {
      const svg = page.locator('lintje-chart svg.lintje-chart__svg').first()
      await svg.waitFor({ state: 'attached' })
      // A chart may draw once at a default width before it has measured itself (WebKit on Linux).
      await svg.evaluate((element) => new Promise((resolve) => {
        const settled = () => (element.viewBox.baseVal.width === element.clientWidth ? resolve() : requestAnimationFrame(settled))
        settled()
        setTimeout(resolve, 3000)
      }))
      return svg.evaluate((element) => [element.viewBox.baseVal.width, element.clientWidth])
    }

    it('on any screen', async () => {
      const drawn = []
      for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 576 }]) {
        const context = await theatre.browser.newContext({ viewport, reducedMotion: 'reduce' })
        drawn.push(await widths(await theatre.open(CHART, { context })))
        await context.close()
      }
      const [width] = drawn[0]
      assert.deepEqual(drawn, Array(3).fill([width, width]))
    })

    // A chart on a slide not yet shown has no width; it draws for real in the overview, at its zoom.
    it('in the overview', async () => {
      const context = await theatre.browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
      const later = deck([SLIDES[1], CHART.match(/<section[\s\S]*<\/section>/)[0]])
      const page = await theatre.open(later, { context })
      const [hidden] = await widths(page)
      await page.keyboard.press('o')
      await page.waitForFunction((hidden) => document.querySelector('lintje-chart').shadowRoot.querySelector('svg[viewBox]').viewBox.baseVal.width !== hidden, hidden)
      const [width, shown] = await widths(page)
      await context.close()
      assert.equal(width, shown)
    })

    // What the check waits for may not keep the deck from starting.
    it('without holding up the deck when one chart cannot be drawn', async () => {
      const broken = CHART.replace(JSON.stringify(chart), JSON.stringify({ description: 'Punten', chart: { kind: 'scatter', series: [{ label: 'Een', color: 'sky-blue', points: [{ label: 'A', x: 1, y: 1 }] }] } }))
      assert.notEqual(broken, CHART)
      const errors = []
      const context = await theatre.browser.newContext({ viewport: { width: 1280, height: 720 } })
      context.on('weberror', (error) => errors.push(error.error().message))
      const page = await theatre.open(broken, { context })
      assert.equal(await page.evaluate(() => [document.documentElement.className, typeof window.slidesCheck].join()), ',function')
      assert.ok(errors.length, 'de fout van de grafiek blijft zichtbaar')
      await context.close()
    })

    it('without holding up the deck on a page that gets no frames', async () => {
      const context = await theatre.browser.newContext({ viewport: { width: 1280, height: 720 } })
      await context.addInitScript(() => (window.requestAnimationFrame = () => 0))
      const page = await theatre.open(CHART, { context })
      assert.equal(await page.evaluate(() => document.documentElement.className), '')
      await context.close()
    })

    // The check measures a chart before its slide comes: that may not use up the chart's entrance.
    it('in from zero when its slide comes, not while the check measures it', async () => {
      const page = await theatre.open(deck([SLIDES[1], CHART.match(/<section[\s\S]*<\/section>/)[0]]))
      const drawnIn = () => page.locator('lintje-chart [data-in-view]').count()
      assert.deepEqual([await drawnIn(), await page.evaluate(() => document.documentElement.className)], [0, ''])
      await page.keyboard.press('ArrowRight')
      await page.locator('lintje-chart [data-in-view]').waitFor()
      await page.close()
    })
  })

  describe('draws its layouts', () => {
    /** Every point of a list, with all slides in a row as in the PDF: its box and its mark. */
    const points = (page) =>
      page.evaluate(() => {
        document.documentElement.classList.add('slides-pdf')
        return [...document.querySelectorAll('.slide [data-field] li')].map((li) => {
          const box = li.getBoundingClientRect()
          const mark = getComputedStyle(li, '::before')
          const layout = li.closest('.slide').dataset.layout
          // The line along the steps is the list's own, where the others draw theirs on the field.
          const line = layout === 'plain-steps' ? getComputedStyle(li.parentElement, '::before').height : ''
          return [layout, Math.round(box.x), Math.round(box.y), Math.round(box.width), mark.content, mark.width, mark.backgroundColor, line]
        })
      })

    it('a list that is its field itself as one inside a field', async () => {
      const example = await readFile(new URL('../examples/begrijpelijke-brieven.html', import.meta.url), 'utf8')
      const fields = Object.values(LAYOUTS).flatMap((layout) => Object.entries(layout.fields).filter(([, field]) => field.kind === 'text' && field.items).map(([name]) => name))
      const pattern = new RegExp(`<div data-field="(${[...new Set(fields)].join('|')})">\\s*<(ul|ol)>([\\s\\S]*?)</\\2>\\s*</div>`, 'g')
      const bare = example.replace(pattern, '<$2 data-field="$1">$3</$2>')
      assert.equal(bare.match(/<(ul|ol) data-field=/g).length, 10)
      const inside = await points(await theatre.open(example, { path: '/examples/in-een-veld.html' }))
      const itself = await points(await theatre.open(bare, { path: '/examples/zelf-het-veld.html' }))
      assert.deepEqual(itself, inside)
    })

    it('a mark and the marks of a list in blue, and white on a blue ground', async () => {
      const text = '<ul><li>Een <mark>woord</mark></li></ul><ol><li>Een</li></ol>'
      const page = await theatre.open(
        deck([
          slide('band-list', `<p data-field="intro">Een zin.</p><div data-field="points">${text}</div>`),
          slide('blue-closing', `<div data-field="text">${text}</div><div data-field="contact"><p>Naam</p></div>`),
          slide('blue-divider', `<span data-field="number">1</span><div data-field="text">${text}</div>`),
        ]),
      )
      const marks = await page.evaluate(() => {
        document.documentElement.classList.add('slides-pdf')
        const probe = document.body.appendChild(document.createElement('i'))
        const colour = (value) => ((probe.style.color = value), getComputedStyle(probe).color)
        const name = { [colour('var(--slide-blue)')]: 'blauw', [colour('var(--slide-on-blue)')]: 'wit' }
        return [...document.querySelectorAll('.slide')].map((slide) => {
          const mark = getComputedStyle(slide.querySelector('mark'))
          const bullet = getComputedStyle(slide.querySelector('ul > li'), '::before')
          const number = getComputedStyle(slide.querySelector('ol > li'), '::before')
          return [mark.backgroundColor, mark.color, bullet.backgroundColor, number.backgroundColor, number.color].map((value) => name[value] ?? value)
        })
      })
      assert.deepEqual(marks, [
        ['blauw', 'wit', 'blauw', 'blauw', 'wit'],
        ['wit', 'blauw', 'wit', 'wit', 'blauw'],
        ['wit', 'blauw', 'wit', 'wit', 'blauw'],
      ])
    })

    it('the label of either statement as a block', async () => {
      const label = '<span data-field="label">Stelling</span><h1>Een stelling</h1>'
      const page = await theatre.open(deck([slide('blue-statement', label), slide('photo-statement', `<img data-field="photo" src="${PHOTO}" alt="Een foto" />${label}`)]))
      const blocks = await page.locator('[data-field="label"]').evaluateAll((labels) =>
        labels.map((label) => {
          const style = getComputedStyle(label)
          return [style.backgroundColor !== 'rgba(0, 0, 0, 0)', style.padding, style.font]
        }),
      )
      assert.equal(blocks[0][0], true)
      assert.deepEqual(blocks[1], blocks[0])
    })

    it('without an optional field, closing up where it stood', async () => {
      const steps = '<div data-field="steps"><ol><li><h3>Een</h3></li><li><h3>Twee</h3></li><li><h3>Drie</h3></li></ol></div>'
      const source = '<div data-field="source"><h3>Naam</h3></div>'
      const page = await theatre.open(
        deck([
          slide('plain-steps', `${steps}<div data-field="result"><h3>Het resultaat</h3><p>Een zin.</p></div>`),
          slide('plain-steps', steps),
          slide('plain-quote-portrait', `<h1>Een citaat</h1><img data-field="portrait" src="${PHOTO}" alt="Een portret" />${source}`),
          slide('plain-quote-portrait', `<h1>Een citaat</h1>${source}`),
        ]),
      )
      const laid = await page.evaluate(() => {
        document.documentElement.classList.add('slides-pdf')
        const [withResult, withoutResult, withPortrait, withoutPortrait] = [...document.querySelectorAll('.slide')]
        const left = (slide, selector) => Math.round(slide.querySelector(selector).getBoundingClientRect().left - slide.getBoundingClientRect().left)
        const width = (slide) => Math.round(slide.querySelector('[data-field="steps"]').getBoundingClientRect().width)
        return {
          plane: [withResult, withoutResult].map((slide) => getComputedStyle(slide, '::before').content),
          steps: [width(withResult), width(withoutResult)],
          source: [withPortrait, withoutPortrait].map((slide) => left(slide, '[data-field="source"]') - left(slide, 'h1')),
        }
      })
      assert.deepEqual(laid, { plane: ['""', 'none'], steps: [730, 1136], source: [120, 0] })
    })

    it('the title of a wall of photos on the first photo, and the source of a chart right under it', async () => {
      const figure = `<figure><img src="${PHOTO}" alt="Een foto" /></figure>`
      const chart = { expandable: false, download: false, description: 'Twee staven', chart: { kind: 'bar', labels: ['A', 'B'], values: [1, 2], color: 'sky-blue' } }
      const page = await theatre.open(
        deck([
          slide('photo-wall', `<h1>Waar onze brieven landen bij mensen thuis in het land</h1><div data-field="photos">${figure.repeat(4)}</div>`),
          slide('band-chart', `<div data-field="chart"><lintje-chart><script type="application/json">${JSON.stringify(chart)}</script></lintje-chart></div><p data-field="source">Bron</p>`),
        ]),
      )
      const gaps = await page.evaluate(() => {
        document.documentElement.classList.add('slides-pdf')
        const box = (selector) => document.querySelector(selector).getBoundingClientRect()
        return [box('[data-field="photos"] > figure').right - box('[data-layout="photo-wall"] > h1').right, box('[data-field="source"]').top - box('[data-field="chart"]').bottom]
      })
      assert.ok(gaps[0] > 0, `de titel loopt ${-gaps[0]} px over de tweede foto`)
      assert.equal(Math.round(gaps[1]), 16)
    })

    it('the contact of the closing with a strip of photos on the margin', async () => {
      const figure = `<figure><img src="${PHOTO}" alt="Een foto" /></figure>`
      const page = await theatre.open(
        deck([slide('blue-closing-photo-strip', `<h1>Bedankt</h1><div data-field="contact"><p>Naam</p></div><p data-field="text">Een zin.</p><div data-field="photos">${figure.repeat(3)}</div>`)]),
      )
      const right = await page.evaluate(() => {
        const slide = document.querySelector('.slide').getBoundingClientRect()
        return Math.round(document.querySelector('[data-field="contact"]').getBoundingClientRect().right - slide.left)
      })
      assert.equal(right, 1280 - 72)
    })
  })

  // Each test opens its own pair of windows, so it runs alone and fails alone.
  describe('with a speaker’s view', () => {
    const contexts = []
    after(() => Promise.all(contexts.map((context) => context.close())))
    const context = async (reducedMotion = 'reduce') => {
      const context = await theatre.browser.newContext({ reducedMotion })
      contexts.push(context)
      return context
    }

    /** The deck on this slide, and the speaker's view it opens with S. */
    const pair = async (hash = '', reducedMotion) => {
      const page = await theatre.open(DECK, { context: await context(reducedMotion), hash })
      const [speaker] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('s')])
      speaker.setDefaultTimeout(5000)
      await speaker.waitForSelector('html[data-slides-ready]', { state: 'attached' })
      return { page, speaker }
    }
    /** The speaker's view alone, opened by its address. */
    const view = async (hash = '', { setup } = {}) => {
      const own = await context()
      await setup?.(own)
      return theatre.open(DECK, { context: own, query: '?presenter', hash })
    }
    const notes = (speaker) => speaker.locator('.slides-presenter__text').innerHTML()
    const button = (speaker, name) => speaker.locator(`.slides-presenter__${name}`)

    it('opens the same deck in a second window', async () => {
      const { speaker } = await pair()
      assert.equal(new URL(speaker.url()).searchParams.has('presenter'), true)
      assert.equal(await speaker.title(), 'Spreker: Een (1/5)')
      assert.equal(await speaker.locator('.slides-presenter__title').textContent(), 'Proefdeck')
      assert.equal(await notes(speaker), '<p class="slides-presenter__empty">Geen notities bij deze dia.</p>')
    })

    it('with Previous, Next and Close of one size', async () => {
      const { speaker } = await pair()
      const heights = await speaker.locator('.slides-presenter__controls lintje-button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height))
      assert.deepEqual(heights, [heights[0], heights[0], heights[0]])
    })

    it('that follows the deck, with the notes of the slide', async () => {
      const { page, speaker } = await pair()
      await page.keyboard.press('ArrowRight')
      await shows(speaker, 2)
      assert.equal(await notes(speaker), '<p>Zeg dit <strong>eerst</strong>.</p>')
      assert.equal(await speaker.locator('.slides-presenter__next').getAttribute('aria-label'), 'Volgende dia: Drie')
    })

    it('that the deck follows, building the slide up for a step forward', async () => {
      const { page, speaker } = await pair('#2', 'no-preference')
      const built = await watchBuilds(page)
      await speaker.keyboard.press('ArrowRight')
      await shows(page, 3)
      await speaker.keyboard.press('ArrowLeft')
      await shows(page, 2)
      await speaker.keyboard.press('ArrowRight')
      await shows(page, 3)
      assert.deepEqual(await built(), ['Drie', 'Drie'])
    })

    it('in the same mode', async () => {
      const { page, speaker } = await pair()
      await page.keyboard.press('d')
      await speaker.waitForFunction(() => document.documentElement.dataset.mode === 'dark')
    })

    it('and says where the deck ends', async () => {
      const { page, speaker } = await pair('#3')
      const end = speaker.locator('.slides-presenter__end')
      assert.equal(await end.isHidden(), true)
      await speaker.keyboard.press('End')
      await shows(page, 5)
      assert.equal(await end.isVisible(), true)
    })

    it('with Vorige and Volgende, each off at its end', async () => {
      const speaker = await view('#2')
      const off = () => Promise.all(['previous', 'forward'].map((name) => button(speaker, name).evaluate((element) => element.disabled)))
      assert.deepEqual(await off(), [false, false])
      await button(speaker, 'previous').click()
      await shows(speaker, 1)
      assert.deepEqual(await off(), [true, false])
      await speaker.keyboard.press('End')
      await shows(speaker, 5)
      assert.deepEqual(await off(), [false, true])
      await button(speaker, 'forward').click()
      await button(speaker, 'previous').click()
      await shows(speaker, 4)
    })

    it('with Reset, that starts the duration again', async () => {
      // A clock that stands still, so only the jump counts.
      const at = new Date('2027-01-01T09:00:00')
      const speaker = await view('', { setup: (own) => own.clock.install({ time: at }).then(() => own.clock.pauseAt(at.getTime() + 1000)) })
      const elapsed = speaker.locator('.slides-presenter__elapsed')
      await speaker.clock.fastForward('01:05')
      assert.equal(await elapsed.textContent(), '0:01:05')
      await button(speaker, 'reset').click()
      assert.equal(await elapsed.textContent(), '0:00:00')
    })

    it('with the overview, which takes the window until Escape', async () => {
      const speaker = await view('#2')
      const state = () => speaker.evaluate(() => [document.documentElement.classList.contains('slides-overview'), document.querySelector('.slides-presenter').hidden])
      await speaker.keyboard.press('o')
      assert.deepEqual(await state(), [true, true])
      await speaker.keyboard.press('ArrowRight')
      await speaker.keyboard.press('Escape')
      assert.deepEqual(await state(), [false, false])
      await shows(speaker, 2)
      assert.equal(await speaker.evaluate(() => document.activeElement.classList.contains('slides-nav__overview')), true)
    })

    it('with Sluiten, after which the window is the deck again', async () => {
      const speaker = await view('#3')
      await button(speaker, 'close').click()
      await speaker.waitForURL((url) => !url.searchParams.has('presenter') && url.hash === '#3')
      await speaker.waitForSelector('html[data-slides-ready]', { state: 'attached' })
      assert.equal(await speaker.locator('.slides-presenter').count(), 0)
    })

    it('and a window that says so when the browser holds it back', async () => {
      const own = await context()
      await own.addInitScript(() => (window.open = () => null))
      const page = await theatre.open(DECK, { context: own })
      await page.locator('.slides-nav__speaker').click()
      assert.equal(await page.locator('lintje-dialog[heading="Tweede venster tegengehouden"]').evaluate((dialog) => dialog.open), true)
    })
  })
})
