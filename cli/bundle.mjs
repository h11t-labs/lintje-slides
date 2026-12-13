// Writes each deck to out/<deck>.html: one file that opens without a server or a network. Modules
// go in an import map as data URLs under bare names (bundle/node_modules/…), because a data URL
// has no folder to resolve a path in. Like the PDF, a deck with findings gets no bundle.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, extname, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { eachDeck, printFindings } from './browser.mjs'
import { decodePath, fileFor, root, types, urlFor } from './server.mjs'

export async function bundle(decks) {
  await mkdir('out', { recursive: true })
  return eachDeck(decks, { dark: false }, async ({ deck, name, page, findings }) => {
    if (findings.length) {
      console.log(`${deck}: geen bundel, eerst ${findings.length === 1 ? 'deze melding' : `deze ${findings.length} meldingen`} oplossen`)
      printFindings(deck, findings)
      return false
    }
    // The icons the deck asked for, and below the ones its script names for later: a button that
    // changes its icon, the speaker's view.
    const loaded = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name))
    const file = `out/${name}.html`
    let html
    try {
      html = await inline(resolve(root, deck), loaded)
    } catch (error) {
      const reason = error.code === 'ENOENT' ? `${relative(root, error.path)} bestaat niet` : error.message
      console.log(`${deck}: geen bundel, ${reason}`)
      return false
    }
    await writeFile(file, html)
    const problems = await offline(page, file)
    if (problems.length) {
      await rm(file)
      console.log(`${deck}: geen bundel, zonder server en netwerk ${problems.length === 1 ? 'gaat dit mis' : 'gaan deze mis'}:`)
      for (const problem of problems) console.log(`  ${problem}`)
      return false
    }
    console.log(file)
    return true
  })
}

// The written bundle, opened from the disk without a network: whatever it still fetches, or what
// fails or differs from the deck, would fail for whoever gets the file, without a word.
async function offline(deckPage, file) {
  const context = await deckPage.context().browser().newContext({ offline: true, viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const href = pathToFileURL(resolve(file)).href
  const problems = []
  page.on('request', (request) => /^(data|blob):/.test(request.url()) || request.url() === href || problems.push(`laadt ${request.url()}`))
  page.on('pageerror', (error) => problems.push(`fout in de pagina: ${error.message}`))
  page.on('console', (message) => message.type() === 'error' && problems.push(`fout in de console: ${message.text()}`))
  try {
    await page.goto(href)
    if (await page.waitForSelector('html[data-slides-ready]', { state: 'attached', timeout: 15000 }).catch(() => null)) {
      for (const { slide, message } of await page.evaluate(() => window.slidesCheck())) problems.push(`dia ${slide}: ${message}`)
    } else problems.push('laadt niet als deck')
  } finally {
    await context.close()
  }
  return [...new Set(problems)]
}

async function inline(deckFile, loaded) {
  let html = await readFile(deckFile, 'utf8')
  const iconFolder = fileFor('/node_modules/lintje/dist-icons/')
  const icons = new Set(loaded.map((url) => /\/dist-icons\/([^/?]+)\.svg/.exec(url)?.[1]).filter(Boolean).map(decodeURIComponent))
  // The emblems of every theme: ?theme= shows another one than the deck loaded.
  for (const file of await readdir(iconFolder)) if (/^embleem-.*\.svg$/.test(file)) icons.add(file.slice(0, -4))

  // A stylesheet goes in, an icon as a data URL; any other link (preconnect, canonical) loads
  // nothing the deck needs, offline or not.
  html = await replace(html, /<link\b[^>]*>/gi, async (tag) => {
    const rel = (attribute(tag, 'rel') ?? '').toLowerCase().split(/\s+/)
    const href = attribute(tag, 'href')
    if (!href) return tag
    if (rel.includes('stylesheet')) return `<style>\n${await css(locate(href, deckFile))}\n</style>`
    if (rel.includes('icon')) return setAttribute(tag, 'href', await dataUrl(locate(href, deckFile)))
    return ''
  })
  // The deck's own <style>: its url() and @import go in as from a stylesheet beside the deck.
  html = await replace(html, /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, async (_, open, text, close) => `${open}${await cssText(text, deckFile)}${close}`)

  // One import map for every module script, before the first: a page takes only one everywhere.
  const imports = {}
  const chart = loaded.some((url) => url.includes('/dist-elements/tag/chart.js'))
  let first = true
  html = await replace(html, /<script\b[^>]*>\s*<\/script>/gi, async (tag) => {
    const src = attribute(tag, 'src')
    if (!src || attribute(tag, 'type')?.toLowerCase() !== 'module') return tag
    const scriptFile = locate(src, deckFile)
    const source = await readFile(scriptFile, 'utf8')
    // Icons the script may show later (a button that changes, the speaker's view): any name in it
    // that is an icon file.
    for (const [, name] of source.matchAll(/['"`=]([a-z]+(?:-[a-z0-9]+)+)['"`]/g)) {
      if (existsSync(resolve(iconFolder, `${name}.svg`))) icons.add(name)
    }
    const entry = await modules(source, scriptFile, imports, { dynamic: chart })
    const map = first ? '<script type="importmap">@@IMPORTMAP@@</script>\n' : ''
    first = false
    return `${map}<script type="module">\n${script(entry)}\n</script>`
  })
  html = html.replace('@@IMPORTMAP@@', () => script(JSON.stringify({ imports })))

  // A photo goes in once, however often the deck shows it: a script sets each <img> from the
  // list before the deck's module runs. Only its src goes in: srcset and <source> would point
  // outside, and the src is the photo the deck checks.
  html = html.replace(/<source\b[^>]*>/gi, (tag) => (attribute(tag, 'srcset') === undefined ? tag : ''))
  const photos = []
  html = html.replace(/<img\b[^>]*>/gi, (tag) => {
    tag = setAttribute(setAttribute(tag, 'srcset', null), 'sizes', null)
    const src = attribute(tag, 'src')
    if (!src || src.startsWith('data:')) return tag
    const photo = /^(https?:)?\/\//i.test(src) ? (src.startsWith('//') ? `https:${src}` : src) : locate(src, deckFile)
    if (!photos.includes(photo)) photos.push(photo)
    return setAttribute(setAttribute(tag, 'src', null), 'data-bundle-photo', String(photos.indexOf(photo)))
  })
  const photoUrls = await Promise.all(photos.map((photo) => (/^https?:/i.test(photo) ? download(photo) : dataUrl(photo))))
  const setPhotos = `<script>
{
  const photos = ${JSON.stringify(photoUrls)}
  for (const img of document.querySelectorAll('img[data-bundle-photo]')) img.src = photos[img.dataset.bundlePhoto]
}
</script>`
  // Classic scripts run while the page parses, before any module: anywhere in the page will do,
  // so a page without </body> or <head> gets them at the end.
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, (end) => `${setPhotos}\n${end}`) : `${html}\n${setPhotos}\n`

  // Lintje fetches each icon by its file name; here the fetch is answered from the bundle.
  const svgs = {}
  for (const icon of [...icons].sort()) {
    const file = fileFor(`/node_modules/lintje/dist-icons/${icon}.svg`)
    svgs[icon] = await readFile(file, 'utf8').catch(() => undefined)
  }
  const shim = `<script>
{
  const icons = ${script(JSON.stringify(svgs))}
  const fetchFile = window.fetch.bind(window)
  window.fetch = (input, init) => {
    const name = /\\/dist-icons\\/([^/?]+)\\.svg/.exec(input instanceof Request ? input.url : String(input))?.[1]
    const svg = name && icons[decodeURIComponent(name)]
    return svg ? Promise.resolve(new Response(svg, { headers: { 'content-type': 'image/svg+xml' } })) : fetchFile(input, init)
  }
}
</script>`
  html = /<head\b[^>]*>/i.test(html) ? html.replace(/<head\b[^>]*>/i, (head) => `${head}\n${shim}`) : `${html}\n${shim}\n`

  // What the bundle could not take in would fail over file:// without a word, so it is an error.
  const outside = [...html.matchAll(/<(?:link|script|img|source)\b[^>]*>/gi)]
    .map(([tag]) => attribute(tag, 'href') ?? attribute(tag, 'src'))
    .filter((url) => url && !/^(data:|#)/i.test(url))
  if (outside.length) throw new Error(`verwijst nog naar ${[...new Set(outside)].join(', ')}`)
  return html
}

// A module's imports, static and dynamic, as minified code writes them too: from"./x.js".
const IMPORT = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(["'])([./][^"'\s]*)\2/g

/**
 * The module's text with each import pointed at the bare name of its file, after putting
 * every module it reaches in `imports`. The entry's dynamic imports are followed only when
 * `dynamic` says the deck needs them (the chart).
 */
async function modules(source, file, imports, { dynamic = true } = {}) {
  const targets = new Map()
  for (const [, keyword, , specifier] of source.matchAll(IMPORT)) {
    if (!dynamic && keyword.includes('(')) continue
    const target = specifier.startsWith('/') ? fileFor(specifier) : resolve(dirname(file), specifier)
    const path = target && existsSync(target) ? urlFor(target) : null
    if (!path) continue
    const key = `bundle${path}`
    targets.set(specifier, key)
    if (key in imports) continue
    imports[key] = ''
    const text = await modules(await readFile(target, 'utf8'), target, imports)
    imports[key] = `data:text/javascript;base64,${Buffer.from(text).toString('base64')}`
  }
  return source.replace(IMPORT, (match, keyword, quote, specifier) =>
    targets.has(specifier) ? `${keyword}${quote}${targets.get(specifier)}${quote}` : match,
  )
}

// A stylesheet with its @imports in it and every url() as a data URL.
async function css(file) {
  return cssText(await readFile(file, 'utf8'), file)
}

async function cssText(text, file) {
  text = await replace(text, /@import\s+(?:url\(\s*(['"]?)([^'")]+)\1\s*\)|(['"])([^'"]+)\3)[^;]*;/gi, (_, __, url, ___, string) => css(locate(url ?? string, file)))
  return replace(text, /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, async (match, _, href) =>
    /^(data:|#|https?:)/i.test(href) ? match : `url("${await dataUrl(locate(href, file))}")`,
  )
}

// A path from the root of the project (/…), served as lintje-slides serves it, or one beside the file.
function locate(href, from) {
  const path = href.split(/[?#]/)[0]
  const file = path.startsWith('/') ? fileFor(decodePath(path)) : resolve(dirname(from), decodePath(path))
  if (!file) throw new Error(`${href} staat buiten het project`)
  return file
}

async function dataUrl(file) {
  const type = types[extname(file)] ?? 'application/octet-stream'
  return `data:${type.split(';')[0]};base64,${(await readFile(file)).toString('base64')}`
}

// A photo from the web goes in too: the bundle opens without a network.
async function download(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} geeft ${response.status}`)
  const type = response.headers.get('content-type')?.split(';')[0] ?? 'application/octet-stream'
  return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`
}

// Script text inside the page: a closing tag in it would end the element early. In code it can
// only stand in a string, a template or a regular expression, where \\/ means /.
function script(source) {
  return source.replace(/<\/(script)/gi, '<\\/$1')
}

// An attribute as HTML writes it: any case, quoted or not.
const value = (name) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i')

function attribute(tag, name) {
  const match = value(name).exec(tag)
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined
}

/** The tag with the attribute set to `to`, or without it when `to` is null. */
function setAttribute(tag, name, to) {
  const without = tag.replace(value(name), '')
  return to === null ? without : without.replace(/^<[a-z]+\b/i, (start) => `${start} ${name}="${to.replaceAll('"', '&quot;')}"`)
}

async function replace(text, pattern, replacer) {
  const parts = await Promise.all([...text.matchAll(pattern)].map((match) => replacer(...match)))
  let index = 0
  return text.replace(pattern, () => parts[index++])
}
