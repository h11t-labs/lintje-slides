// A static server over the project the command runs in: module scripts do not load over file://.
// /node_modules/@lintje/slides/ and /node_modules/lintje/ always serve the copies this command was
// installed with, wherever npm put them, so a deck and its scripts load one Lintje.
import { createServer } from 'node:http'
import { readdir, readFile, realpath, stat } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = process.cwd()
const own = fileURLToPath(new URL('..', import.meta.url))
const lintje = dirname(createRequire(import.meta.url).resolve('lintje/package.json'))
const mounts = [
  ['/node_modules/@lintje/slides/', own],
  ['/node_modules/lintje/', lintje],
  ['/', root],
]
export const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
}

/** The file a URL path serves, or null outside the mounts. */
export function fileFor(pathname) {
  const [prefix, base] = mounts.find(([prefix]) => pathname.startsWith(prefix))
  const file = resolve(base, `.${pathname.slice(prefix.length - 1)}`)
  return file === base || file.startsWith(base.endsWith(sep) ? base : base + sep) ? file : null
}

/** The URL path a file is served at: the other way round from fileFor, the deepest mount first. */
export function urlFor(file) {
  for (const [prefix, base] of [...mounts].sort((a, b) => b[1].length - a[1].length)) {
    const path = relative(base, file)
    if (!path.startsWith('..') && !isAbsolute(path)) return prefix + path.split(sep).join('/')
  }
  return null
}

// Each run of valid %-codes decoded; a broken one stays as written, so a bad URL is a 404, not a crash.
export function decodePath(path) {
  const decode = (codes) => {
    try {
      return decodeURIComponent(codes)
    } catch {
      return codes
    }
  }
  return path.replace(/(?:%[0-9a-f]{2})+/gi, (codes) => (decode(codes) === codes ? codes.replace(/%[0-9a-f]{2}/gi, decode) : decode(codes)))
}

// Only what a deck can mean: no dotfiles (.git, .env), and no symlink that leads out of its mount.
async function servable(pathname) {
  if (pathname.split('/').some((segment) => segment.startsWith('.'))) return null
  const file = fileFor(pathname)
  if (!file) return null
  const [, base] = mounts.find(([prefix]) => pathname.startsWith(prefix))
  const [real, realBase] = await Promise.all([realpath(file), realpath(base)])
  return real === realBase || real.startsWith(realBase.endsWith(sep) ? realBase : realBase + sep) ? real : null
}

export function serve(port = Number(process.env.PORT ?? 5190)) {
  const server = createServer(async (request, response) => {
    try {
      // Another Host is a page elsewhere that reached this port by DNS rebinding.
      const { port: own } = server.address()
      if (![`127.0.0.1:${own}`, `localhost:${own}`].includes(request.headers.host)) {
        response.writeHead(403).end('Verboden')
        return
      }
      let pathname = decodePath(new URL(request.url, 'http://x').pathname)
      if (pathname.endsWith('/')) pathname += 'index.html'
      const file = await servable(pathname)
      if (!file) throw new Error('outside')
      const body = await readFile(file)
      response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
      response.end(body)
    } catch {
      response.writeHead(404).end('Niet gevonden')
    }
  })
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(port, '127.0.0.1', () => done(server))
  })
}

/** The URL path of a deck, from its path relative to the project. */
export function urlOf(deck) {
  return `/${deck.split(sep).map(encodeURIComponent).join('/')}`
}

const skip = new Set(['node_modules', 'out'])

// A deck has a <section> with the class slide, however the attribute is quoted. A code example
// writes &lt;section and does not count.
const SECTION = /<section\b[^>]*?\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi
export function isDeck(html) {
  return [...html.matchAll(SECTION)].some((match) => (match[1] ?? match[2] ?? match[3]).split(/\s+/).includes('slide'))
}

async function walk(dir, found) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || skip.has(entry.name)) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) await walk(path, found)
    else if (entry.name.endsWith('.html') && isDeck(await readFile(path, 'utf8'))) found.push(path)
  }
  return found
}

/** Every deck of the project, relative to it: each .html file with a slide, outside node_modules/ and out/. */
export async function allDecks() {
  return (await walk(root, [])).map((path) => relative(root, path)).sort()
}

// A deck is a path, or the bare name of a deck in the project. Without one, every deck in the
// project; serve also starts without any.
export async function findDecks(names = [], { required = true } = {}) {
  if (!names.length) {
    const decks = await allDecks()
    if (!decks.length && required) fail('geen deck gevonden: geef het pad van een .html-bestand')
    return decks
  }
  let known
  const decks = []
  for (const name of names) {
    const path = resolve(root, name)
    if (await stat(path).then((s) => s.isFile(), () => false)) {
      if (relative(root, path).startsWith('..')) fail(`${name} staat buiten deze map; start lintje-slides in de map van het project`)
      decks.push(relative(root, path))
      continue
    }
    // A path with a folder means that file, never another deck of the same name.
    if (/[\\/]/.test(name)) fail(`${name} bestaat niet`)
    known ??= await allDecks()
    const file = name.replace(/(\.html)?$/, '.html')
    const matches = known.filter((path) => basename(path) === file)
    if (!matches.length) fail(`${name} bestaat niet, en geen deck in deze map heet ${file}`)
    if (matches.length > 1) fail(`meer decks heten ${file}: ${matches.join(', ')}; geef het pad`)
    decks.push(matches[0])
  }
  return decks
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
