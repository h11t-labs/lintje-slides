// Writes each deck to out/<deck>.pdf, one page per slide, after the check: a deck with findings
// gets no PDF. Dark writes the dark deck to out/<deck>-dark.pdf.
import { mkdir } from 'node:fs/promises'
import { eachDeck, printFindings } from './browser.mjs'

// Chromium writes a variable font as Type3, and Preview and Safari then break words apart when you
// search or copy. These are RijksSans at the weights the slides use, made from Lintje's variable
// files with fontTools: instantiateVariableFont(font, {'wght': n}, updateFontNames=False).
const FACES = [
  ['RijksSans-400', 'normal', 400, '1 512'],
  ['RijksSans-625', 'normal', 625, '513 662'],
  ['RijksSans-700', 'normal', 700, '663 1000'],
  ['RijksSans-Italic-400', 'italic', 400, '1 550'],
  ['RijksSans-Italic-700', 'italic', 700, '551 1000'],
]
const fontFaces = FACES.map(
  ([file, style, , range]) =>
    `@font-face { font-family: 'RijksSans'; font-style: ${style}; font-weight: ${range}; src: url('/node_modules/@lintje/slides/cli/fonts/${file}.woff2') format('woff2') }`,
).join('\n')
const fonts = FACES.map(([, style, weight]) => `${style} ${weight} 16px RijksSans`)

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
    // Lintje's variable faces go: with both, Chromium picks between overlapping weights unpredictably.
    await page.evaluate(() => {
      const drop = (sheet) => {
        for (let index = sheet.cssRules.length - 1; index >= 0; index--) {
          const rule = sheet.cssRules[index]
          if (rule instanceof CSSImportRule && rule.styleSheet) drop(rule.styleSheet)
          else if (rule instanceof CSSFontFaceRule && /^['"]?RijksSans['"]?$/.test(rule.style.getPropertyValue('font-family'))) sheet.deleteRule(index)
        }
      }
      for (const sheet of document.styleSheets) drop(sheet)
    })
    await page.addStyleTag({ content: fontFaces })
    await page.evaluate(async (fonts) => {
      await Promise.all(fonts.map((font) => document.fonts.load(font)))
      document.documentElement.classList.add('slides-pdf')
    }, fonts)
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
