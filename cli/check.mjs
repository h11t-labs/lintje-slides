// Checks each deck against its layouts and lists what does not fit. With images, it also writes
// a PNG per slide to out/<deck>/, to look at.
import { mkdir } from 'node:fs/promises'
import { eachDeck, printFindings } from './browser.mjs'
import { sheet as writeSheet } from './sheet.mjs'

export function check(decks, { images = false, sheet = false, dark = false } = {}) {
  return eachDeck(decks, { dark }, async ({ deck, name, page, findings, broken }) => {
    const count = await page.locator('.slide').count()
    if (findings.length) {
      console.log(`${deck}: ${findings.length} ${findings.length === 1 ? 'melding' : 'meldingen'}`)
      printFindings(deck, findings)
    } else if (!broken) {
      // An error in the page is not in order, even if the check finds nothing.
      console.log(`${deck}: ${count} ${count === 1 ? 'dia' : "dia's"}, in orde`)
    }
    // A page without slides has nothing to picture.
    if (images && count) {
      const dir = `out/${name}${dark ? '-dark' : ''}`
      await mkdir(dir, { recursive: true })
      await page.addStyleTag({ content: '.slides-nav { display: none }' })
      for (let number = 1; number <= count; number++) {
        await page.evaluate((n) => (location.hash = String(n)), number)
        await page.waitForFunction((n) => document.querySelectorAll('.slide')[n - 1].classList.contains('is-current'), number)
        // A chart that comes into view measures and draws in the frame after.
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
        await page.screenshot({ path: `${dir}/${String(number).padStart(2, '0')}.png` })
      }
      console.log(`  beelden in ${dir}/`)
    }
    if (sheet && count) console.log(`  overzicht in ${await writeSheet(page, name, { dark })}`)
    return findings.length === 0
  })
}
