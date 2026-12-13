// Opens each deck in Chromium, for the check and the PDF. Playwright loads only here: serve needs
// no browser.
import { createRequire } from 'node:module'
import { basename, dirname, join, relative } from 'node:path'
import { allDecks, root, serve, urlOf } from './server.mjs'

export async function eachDeck(decks, { dark }, visit) {
  let chromium
  try {
    ;({ chromium } = await import('playwright'))
  } catch (error) {
    console.error(`Playwright laadt niet (${error.message.split('\n')[0]}); installeer het pakket opnieuw: npm install`)
    process.exit(1)
  }
  const server = await serve(0)
  const { port } = server.address()
  const browser = await chromium.launch().catch((error) => {
    server.close()
    console.error(`Chromium start niet (${error.message.split('\n')[0]}); eenmalig: ${installCommand()}`)
    process.exit(1)
  })
  let failed = false
  const names = outputNames([...new Set([...(await allDecks()), ...decks])])
  try {
    for (const deck of decks) {
      // Reduced motion: slides and charts stand at once, as the check and the PDF want them.
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
      // The same error at every render is one message.
      const errors = new Set()
      let broken = false
      page.on('pageerror', (error) => {
        failed = broken = true
        if (errors.has(error.message)) return
        errors.add(error.message)
        console.error(`${deck}: fout in de pagina (${error.message})`)
      })
      // What is still loading when the page times out: a photo on a host that does not answer.
      const open = new Set()
      page.on('request', (request) => open.add(request.url()))
      page.on('requestfinished', (request) => open.delete(request.url()))
      page.on('requestfailed', (request) => open.delete(request.url()))
      // A script that does not come: the deck cannot start, whatever its <head> says.
      const missing = []
      page.on('response', (response) => response.status() >= 400 && response.request().resourceType() === 'script' && missing.push(new URL(response.url()).pathname))
      try {
        await page.goto(`http://127.0.0.1:${port}${urlOf(deck)}?mode=${dark ? 'dark' : 'light'}`, { waitUntil: 'networkidle' })
        // slides.js puts its bar in as soon as its modules are in, which networkidle waits for; a
        // page without it never becomes a deck, so that takes a moment, not the full wait. A page
        // without slides gets no bar, but is ready at once.
        const deckScript = await page.waitForSelector('.slides-nav, html[data-slides-ready]', { state: 'attached', timeout: 2000 }).catch(() => null)
        const ready = deckScript && (await page.waitForSelector('html[data-slides-ready]', { state: 'attached', timeout: 15000 }).catch(() => null))
        if (!ready) {
          failed = true
          // An error in the page has said why already.
          if (missing.length) console.error(`${deck}: laadt niet als deck; ${missing.join(', ')} ${missing.length > 1 ? 'zijn' : 'is'} er niet`)
          else if (!broken) console.error(`${deck}: laadt niet als deck; staan de twee regels van @lintje/slides in de <head>?`)
        } else {
          const findings = await page.evaluate(() => window.slidesCheck())
          if ((await visit({ deck, name: names.get(deck), page, findings, broken })) === false) failed = true
        }
      } catch (error) {
        if (error.name !== 'TimeoutError') throw error
        failed = true
        console.error(`${deck}: laadt niet binnen 30 s${open.size ? `; wacht nog op ${[...open].join(', ')}` : ''}`)
      }
      await page.close()
    }
  } finally {
    await browser.close()
    server.close()
  }
  return !failed
}

// The name of what a deck writes in out/: its file name, or with its folders when another deck of
// the project has that name too, whichever of them this run takes. Both separators, for Windows.
export function outputNames(decks) {
  const base = (deck) => basename(deck).replace(/\.html$/, '')
  const folders = (deck) =>
    deck
      .replace(/\.html$/, '')
      .split(/[\\/]/)
      .filter((part) => part && part !== '.')
      .join('-')
  return new Map(decks.map((deck) => [deck, decks.filter((other) => base(other) === base(deck)).length > 1 ? folders(deck) : base(deck)]))
}

// The Chromium of the Playwright this command loads: a project with a Playwright of its own puts
// this one deeper, and npx playwright would install the browser of the other.
function installCommand() {
  const require = createRequire(import.meta.url)
  const own = dirname(require.resolve('playwright/package.json'))
  let project
  try {
    project = dirname(createRequire(join(root, 'package.json')).resolve('playwright/package.json'))
  } catch {}
  if (project === own) return 'npx playwright install chromium'
  const cli = join(own, require('playwright/package.json').bin.playwright)
  const path = relative(root, cli)
  return `node ${path.startsWith('..') ? cli : path} install chromium`
}

export function printFindings(deck, findings) {
  // A finding of the page itself has no slide, and a slide without a layout no name.
  for (const { slide, layout, message } of findings) console.log(`  ${slide ? `dia ${slide}${layout ? ` (${layout})` : ''}: ` : ''}${message}`)
}
