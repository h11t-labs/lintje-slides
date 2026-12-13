// Writes each deck to out/<deck>.pdf, one page per slide, after the check: a deck with findings
// gets no PDF. Dark writes the dark deck to out/<deck>-dark.pdf.
import { mkdir } from 'node:fs/promises'
import { eachDeck, printFindings } from './browser.mjs'

export async function pdf(decks, { dark = false } = {}) {
  await mkdir('out', { recursive: true })
  return eachDeck(decks, { dark }, async ({ deck, name, page, findings }) => {
    if (findings.length) {
      console.log(`${deck}: geen pdf, eerst ${findings.length === 1 ? 'deze melding' : `deze ${findings.length} meldingen`} oplossen`)
      printFindings(deck, findings)
      return false
    }
    // Lintje keeps paper light; this PDF is the slides as the screen shows them, dark included.
    await page.emulateMedia({ media: 'screen' })
    await page.evaluate(() => document.documentElement.classList.add('slides-pdf'))
    // Every slide is shown now: a chart measures its new box before it is printed.
    await page.waitForTimeout(500)
    // The deck's own title, not the current slide's that the deck shows in the tab.
    await page.evaluate(async () => {
      const html = await (await fetch(location.pathname)).text()
      document.title = new DOMParser().parseFromString(html, 'text/html').title
    })
    const file = `out/${name}${dark ? '-dark' : ''}.pdf`
    // Tagged: a structure, the language of the deck and a bookmark per slide title.
    await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true })
    console.log(file)
    return true
  })
}
