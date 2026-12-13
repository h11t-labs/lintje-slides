// The command in a project of its own, as someone who installed the package runs it: which decks it
// finds, what check, pdf and bundle print and write, and when they refuse.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, symlink, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFile, spawn } from 'node:child_process'
import { createServer as createWebServer, request } from 'node:http'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { after, before, describe, it } from 'node:test'
import { chromium } from 'playwright'
import { serve } from '../cli/server.mjs'
import { PHOTO, deck, project, repo, run, slide, words } from './helpers.mjs'

const list = (intro = 'Een zin.') => `<p data-field="intro">${intro}</p><ul data-field="points"><li>Een</li><li>Twee</li><li>Drie</li></ul>`
const GOOD = deck([slide('band-list', list()), slide('band-list', list())])
const FAULTY = deck([slide('band-list', list()), slide('band-list', list(words(25))), slide('band-lijst', '')])
const FINDINGS = ['  dia 2 (band-list): veld "intro": hoogstens 24 woorden, nu 25', '  dia 3 (band-lijst): onbekende indeling "band-lijst"']
// Three slides that differ in more than their number, so an image or a page of each tells them apart.
const THREE = deck(['Een', 'Twee', 'Drie'].map((title) => slide('band-list', `<h1>${title}</h1>${list()}`)))

/** How light a PNG is at this point, from 0 to 255: the ground of a slide shows light or dark. */
async function lightness(file, [x, y]) {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    return await page.evaluate(
      async ([data, x, y]) => {
        const img = new Image()
        img.src = `data:image/png;base64,${data}`
        await img.decode()
        const canvas = new OffscreenCanvas(img.width, img.height)
        const context = canvas.getContext('2d')
        context.drawImage(img, 0, 0)
        const [r, g, b] = context.getImageData(x, y, 1, 1).data
        return Math.round((r + g + b) / 3)
      },
      [(await readFile(file)).toString('base64'), x, y],
    )
  } finally {
    await browser.close()
  }
}

// A chart of the wrong shape is a finding on its slide, and the only message: Lintje never throws.
describe('a chart of the wrong shape', () => {
  it('is a finding on its slide, without an error in the page', async () => {
    const chart = '<div data-field="chart"><lintje-chart><script type="application/json">{ "chart": { "kind": "grouped-bar", "labels": ["A"] } }</script></lintje-chart></div>'
    const folder = await project({ 'grafiek.html': deck([slide('band-list', list()), slide('band-chart', chart)]) })
    const { code, stdout, stderr } = await run(folder.dir, 'check')
    await folder.remove()
    assert.deepEqual([code, stdout.trimEnd().split('\n'), stderr], [1, ['grafiek.html: 1 melding', '  dia 2 (band-chart): veld "chart": grouped-bar heeft een lijst in "series"'], ''])
  })
})

describe('lintje-slides', () => {
  let folder
  before(async () => {
    folder = await project({
      'goed.html': GOOD,
      'drie.html': THREE,
      'map/ook goed.html': GOOD,
      'enkel.html': GOOD.replaceAll('class="slide"', "class=' slide '"),
      'fout.html': FAULTY,
      // None of these is a deck of the project.
      'pagina.html': '<!doctype html><title>Een pagina</title><p>Geen dia.</p>',
      'uitleg.html': '<!doctype html><title>Uitleg</title><pre><code>&lt;section class="slide"&gt;</code></pre>',
      'out/oud.html': FAULTY,
      'node_modules/pakket/deck.html': FAULTY,
      '.verborgen/deck.html': FAULTY,
    })
  })
  after(() => folder.remove())

  const lines = (text) => text.trimEnd().split('\n')
  const cli = (...args) => run(folder.dir, ...args)

  describe('without a deck', () => {
    it('says so in a folder that has none', async () => {
      const empty = await project({ 'pagina.html': '<!doctype html><title>Een pagina</title><p>Geen dia.</p>' })
      const { code, stderr } = await run(empty.dir, 'check')
      await empty.remove()
      assert.deepEqual([code, stderr], [1, 'geen deck gevonden: geef het pad van een .html-bestand\n'])
    })

    it('takes every deck of the project', async () => {
      const { code, stdout } = await cli('check')
      assert.deepEqual(lines(stdout), [
        "drie.html: 3 dia's, in orde",
        "enkel.html: 2 dia's, in orde",
        'fout.html: 2 meldingen',
        ...FINDINGS,
        "goed.html: 2 dia's, in orde",
        "map/ook goed.html: 2 dia's, in orde",
      ])
      assert.equal(code, 1)
    })
  })

  describe('with a deck', () => {
    it('takes a path', async () => {
      const { code, stdout } = await cli('check', 'map/ook goed.html')
      assert.deepEqual([code, lines(stdout)], [0, ["map/ook goed.html: 2 dia's, in orde"]])
    })

    it('takes the name of a deck in the project', async () => {
      const { code, stdout } = await cli('check', 'ook goed')
      assert.deepEqual([code, lines(stdout)], [0, ["map/ook goed.html: 2 dia's, in orde"]])
    })

    it('says so when there is none of that name', async () => {
      const { code, stderr } = await cli('check', 'weg')
      assert.deepEqual([code, lines(stderr)], [1, ['weg bestaat niet, en geen deck in deze map heet weg.html']])
    })

    it('takes no other deck for a path that does not exist', async () => {
      const { code, stderr } = await cli('check', 'weg/goed.html')
      assert.deepEqual([code, lines(stderr)], [1, ['weg/goed.html bestaat niet']])
    })

    it('says so when it stands outside the project', async () => {
      const { code, stderr } = await cli('check', join(repo, 'examples/begrijpelijke-brieven.html'))
      assert.equal(code, 1)
      assert.match(stderr, /staat buiten deze map; start lintje-slides in de map van het project/)
    })
  })

  describe('with a command it does not know', () => {
    it('shows how it works', async () => {
      const { code, stdout } = await cli('help')
      assert.equal(code, 0)
      assert.match(stdout, /^lintje-slides <opdracht> \[deck\.html …\]/)
    })

    it('fails on an unknown command', async () => {
      assert.equal((await cli('controleer')).code, 2)
    })

    it('shows how it works with --help or -h after a command', async () => {
      const results = await Promise.all([cli('check', '--help'), cli('pdf', 'goed', '-h')])
      assert.deepEqual(
        results.map(({ code, stdout }) => [code, /^lintje-slides <opdracht>/.test(stdout)]),
        [
          [0, true],
          [0, true],
        ],
      )
    })

    it('fails on an option it does not know', async () => {
      const { code, stderr } = await cli('check', '-x', 'goed')
      assert.equal(code, 2)
      assert.match(stderr, /^-x hoort niet bij check/)
    })

    it('fails on an option of another command', async () => {
      const { code, stderr } = await cli('pdf', '--images', 'goed')
      assert.equal(code, 2)
      assert.match(stderr, /^--images hoort niet bij pdf/)
    })
  })

  describe('check', () => {
    it('lists what does not fit and fails', async () => {
      const { code, stdout } = await cli('check', 'fout')
      assert.deepEqual([code, lines(stdout)], [1, ['fout.html: 2 meldingen', ...FINDINGS]])
    })

    // A point on the ground of a slide, right of its list and under its band.
    const GROUND = [1180, 420]
    const images = (dir) => Promise.all(['01.png', '02.png', '03.png'].map((file) => readFile(join(folder.dir, dir, file))))

    it('writes an image of each slide with --images', async () => {
      const { code, stdout } = await cli('check', '--images', 'drie')
      assert.deepEqual([code, lines(stdout)], [0, ["drie.html: 3 dia's, in orde", '  beelden in out/drie/']])
      assert.deepEqual((await readdir(join(folder.dir, 'out/drie'))).sort(), ['01.png', '02.png', '03.png'])
      const [one, two, three] = await images('out/drie')
      assert.deepEqual([one.equals(two), two.equals(three), one.equals(three)], [false, false, false])
      assert.ok((await lightness(join(folder.dir, 'out/drie/01.png'), GROUND)) > 200)
    })

    it('keeps the dark images apart, and dark', async () => {
      const { code } = await cli('check', '--images', '--dark', 'drie')
      assert.equal(code, 0)
      assert.deepEqual((await readdir(join(folder.dir, 'out/drie-dark'))).sort(), ['01.png', '02.png', '03.png'])
      const [one, two] = await images('out/drie-dark')
      assert.equal(one.equals(two), false)
      assert.ok((await lightness(join(folder.dir, 'out/drie-dark/01.png'), GROUND)) < 80)
    })

    // A PNG says its width in bytes 16 to 20.
    const width = async (file) => (await readFile(join(folder.dir, file))).readUInt32BE(16)

    it('writes all slides in one image with --sheet, at twice the pixels', async () => {
      const { code, stdout } = await cli('check', '--sheet', 'goed')
      assert.deepEqual([code, lines(stdout)], [0, ["goed.html: 2 dia's, in orde", '  overzicht in out/goed-overzicht.png']])
      assert.equal(await width('out/goed-overzicht.png'), 2 * 1280)
      assert.ok((await lightness(join(folder.dir, 'out/goed-overzicht.png'), [10, 10])) > 200)
    })

    it('keeps the dark sheet apart, and dark', async () => {
      const { code, stdout } = await cli('check', '--sheet', '--dark', 'goed')
      assert.deepEqual([code, lines(stdout)], [0, ["goed.html: 2 dia's, in orde", '  overzicht in out/goed-dark-overzicht.png']])
      assert.equal(await width('out/goed-dark-overzicht.png'), 2 * 1280)
      assert.ok((await lightness(join(folder.dir, 'out/goed-dark-overzicht.png'), [10, 10])) < 80)
    })

    it('writes the sheet next to the images, for a deck with findings too', async () => {
      const { code, stdout } = await cli('check', '--images', '--sheet', 'fout')
      assert.deepEqual([code, lines(stdout)], [1, ['fout.html: 2 meldingen', ...FINDINGS, '  beelden in out/fout/', '  overzicht in out/fout-overzicht.png']])
      assert.equal(existsSync(join(folder.dir, 'out/fout-overzicht.png')), true)
    })

    it('counts one slide as one, and names no layout a slide does not have', async () => {
      const page = await project({ 'een.html': deck([slide('band-list', list())]), 'kaal.html': deck(['<section class="slide"><h1>Titel</h1></section>']) })
      const { code, stdout } = await run(page.dir, 'check')
      await page.remove()
      assert.deepEqual([code, lines(stdout)], [1, ['een.html: 1 dia, in orde', 'kaal.html: 1 melding', '  dia 1: de dia heeft geen data-layout']])
    })

    it('fails a page without slides', async () => {
      const page = await project({ 'leeg.html': deck([`<section class="dia" data-layout="band-list"><h1>Titel</h1>${list()}</section>`]) })
      const { code, stdout } = await run(page.dir, 'check', 'leeg.html', '--images', '--sheet')
      await page.remove()
      assert.deepEqual([code, lines(stdout)], [1, ['leeg.html: 1 melding', '  geen <section class="slide"> gevonden: elke dia is een <section class="slide">']])
    })

    it('fails a page with an error in a script, and does not call it in order', async () => {
      const page = await project({ 'kapot.html': GOOD.replace('</head>', '<script>throw new Error("stuk")</script></head>') })
      const { code, stdout, stderr } = await run(page.dir, 'check')
      await page.remove()
      assert.deepEqual([code, stdout, lines(stderr)], [1, '', ['kapot.html: fout in de pagina (stuk)']])
    })

    it('names the script that does not come', { timeout: 30000 }, async () => {
      const page = await project({ 'weg.html': GOOD.replace('src/slides.js', 'src/weg.js') })
      const { code, stderr } = await run(page.dir, 'check')
      await page.remove()
      assert.deepEqual([code, lines(stderr)], [1, ['weg.html: laadt niet als deck; /node_modules/@lintje/slides/src/weg.js is er niet']])
    })

    it('says so without the long wait when a page does not load as a deck', { timeout: 10000 }, async () => {
      const page = await project({ 'los.html': '<!doctype html><title>Los</title><section class="slide"><h1>Titel</h1></section>' })
      const { code, stderr } = await run(page.dir, 'check')
      await page.remove()
      assert.deepEqual([code, lines(stderr)], [1, ['los.html: laadt niet als deck; staan de twee regels van @lintje/slides in de <head>?']])
    })
  })

  describe('pdf', () => {
    const pdf = (file) => readFile(join(folder.dir, file), 'latin1')
    const pages = async (file) => (await pdf(file)).match(/\/Type\s*\/Page\b(?!s)/g).length
    let written
    before(async () => (written = await cli('pdf', 'drie')))

    it('writes a page per slide', async () => {
      assert.deepEqual([written.code, lines(written.stdout)], [0, ['out/drie.pdf']])
      assert.equal(await pages('out/drie.pdf'), 3)
    })

    it('with pages of the size of a slide', async () => {
      const boxes = (await pdf('out/drie.pdf')).match(/\/MediaBox\s*\[[^\]]*\]/g)
      assert.deepEqual(boxes, Array(3).fill('/MediaBox [0 0 960 540]'))
    })

    // A bookmark points at its page and at the place of the title on it: each slide stands on a
    // page of its own, in order, at the top as on the screen.
    it('with each slide on its own page, in the same place', async () => {
      const text = await pdf('out/drie.pdf')
      const order = /\/Kids\s*\[([^\]]*)\]/.exec(text)[1].match(/\d+ 0 R/g)
      const marks = [...text.matchAll(/\/Title \(([^)]*)\)\s*\/Dest\s*\[(\d+ 0 R)\s*\/XYZ\s+[\d.]+\s+([\d.]+)/g)]
      assert.deepEqual(
        marks.map(([, title, page]) => [title, order.indexOf(page) + 1]),
        [
          ['Een', 1],
          ['Twee', 2],
          ['Drie', 3],
        ],
      )
      // From the bottom of a page of 540 points high: the title stands in the band at the top.
      const heights = marks.map(([, , , y]) => Number(y))
      assert.ok(Math.max(...heights) - Math.min(...heights) < 4 && Math.min(...heights) > 400, String(heights))
    })

    // Tagged, so a screen reader gets the structure; the title of the deck, not of slide 1 with (1/3).
    it('is tagged, in the language of the deck, with the deck as its title and a bookmark per slide', async () => {
      const text = await pdf('out/drie.pdf')
      assert.deepEqual(
        [/\/StructTreeRoot/.test(text), /\/Lang \(nl\)/.test(text), text.match(/\/Title \([^)]*\)/g).sort()],
        [true, true, ['/Title (Drie)', '/Title (Een)', '/Title (Proefdeck)', '/Title (Twee)']],
      )
    })

    // Chromium writes a variable font as Type3, and Preview and Safari then break the words apart.
    it('writes RijksSans as a font, not as Type3 drawings', async () => {
      const text = await pdf('out/drie.pdf')
      assert.deepEqual([/\/BaseFont \/[A-Z]{6}\+RijksSans/.test(text), /\/Subtype\s*\/Type3/.test(text)], [true, false])
    })

    /** The colour the first page is filled with, its ground: from 0 for black to 1 for white. */
    const ground = async (file) => {
      const bytes = await readFile(join(folder.dir, file))
      const text = bytes.toString('latin1')
      const contents = /\/Contents (\d+) 0 R/.exec(text)[1]
      const head = new RegExp(`\\b${contents} 0 obj\\s*<<[^]*?/Length (\\d+)[^]*?>>\\s*stream\\r?\\n`).exec(text)
      const start = head.index + head[0].length
      const stream = inflateSync(bytes.subarray(start, start + Number(head[1]))).toString('latin1')
      const [r, g, b] = /([\d.]+) ([\d.]+) ([\d.]+) rg/.exec(stream).slice(1).map(Number)
      return (r + g + b) / 3
    }

    it('keeps the dark one apart, and dark', async () => {
      const { code, stdout } = await cli('pdf', '--dark', 'drie')
      assert.deepEqual([code, lines(stdout)], [0, ['out/drie-dark.pdf']])
      assert.equal(await pages('out/drie-dark.pdf'), 3)
      assert.deepEqual([(await ground('out/drie.pdf')) > 0.8, (await ground('out/drie-dark.pdf')) < 0.3], [true, true])
    })

    it('writes nothing for a deck with findings', async () => {
      const { code, stdout } = await cli('pdf', 'fout')
      assert.deepEqual([code, lines(stdout)], [1, ['fout.html: geen pdf, eerst deze 2 meldingen oplossen', ...FINDINGS]])
      assert.equal(existsSync(join(folder.dir, 'out/fout.pdf')), false)
    })
  })

  describe('bundle', () => {
    it('writes nothing for a deck with findings', async () => {
      const { code, stdout } = await cli('bundle', 'fout')
      assert.deepEqual([code, lines(stdout)], [1, ['fout.html: geen bundel, eerst deze 2 meldingen oplossen', ...FINDINGS]])
      assert.equal(existsSync(join(folder.dir, 'out/fout.html')), false)
    })

    // Each a deck that HTML allows and the bundle once took in only in part, without a word.
    const png = Buffer.from(PHOTO.split(',')[1], 'base64')
    const photoSlide = (img) => slide('photo-panel', `${img}<p data-field="text">Een zin.</p>`)
    const decks = [
      ['without <head> and </body>', deck([slide('band-list', list()), photoSlide('<img data-field="photo" src="foto.png" alt="Een foto" />')]).replace(/<\/?head>/g, '').replace('</body>', '')],
      ['with a src in capitals and without quotes', deck([slide('band-list', list()), photoSlide('<IMG data-field="photo" SRC=foto.png alt="Een foto" />')])],
      ['with @import "…" and url() in its own <style>', GOOD.replace('</head>', '<style>@import "eigen.css"; body { background-image: url(foto.png) }</style></head>')],
      ['with an icon and a preconnect', GOOD.replace('</head>', '<link rel="icon" href="foto.png" /><link rel="preconnect" href="https://example.com" /></head>')],
    ]
    for (const [what, html] of decks) {
      it(`takes in all of a deck ${what}`, async () => {
        await mkdir(join(folder.dir, 'los'), { recursive: true })
        await writeFile(join(folder.dir, 'los/deck.html'), html)
        await writeFile(join(folder.dir, 'los/foto.png'), png)
        await writeFile(join(folder.dir, 'los/eigen.css'), '.slide { outline-color: transparent; background-position: center } div { background-image: url("foto.png") }')
        const { code, stdout } = await cli('bundle', 'los/deck.html')
        assert.deepEqual([code, stdout], [0, 'out/deck.html\n'])
        const bundled = await readFile(join(folder.dir, 'out/deck.html'), 'utf8')
        assert.deepEqual([bundled.includes(PHOTO.split(',')[1]), /(src|href)=["']?(foto\.png|eigen\.css)|@import "eigen|url\(["']?foto/i.test(bundled)], [true, false])
      })
    }

    it('writes nothing when the bundle still fetches something from the disk', async () => {
      await writeFile(join(folder.dir, 'haalt.html'), GOOD.replace('</head>', '<script type="module">fetch("data.json")</script></head>'))
      const { code, stdout } = await cli('bundle', 'haalt')
      // The rest are Chromium's words: that file:// does not fetch, and the error in the page.
      assert.deepEqual([code, lines(stdout)[0], lines(stdout).some((line) => line.includes('out/data.json'))], [1, 'haalt.html: geen bundel, zonder server en netwerk gaan deze mis:', true])
      assert.equal(existsSync(join(folder.dir, 'out/haalt.html')), false)
    })

    it('says which file of the deck it misses', async () => {
      await writeFile(join(folder.dir, 'mist.html'), GOOD.replace('</head>', '<link rel="stylesheet" href="eigen.css" /></head>'))
      const { code, stdout } = await cli('bundle', 'mist')
      assert.deepEqual([code, lines(stdout)], [1, ['mist.html: geen bundel, eigen.css bestaat niet']])
    })
  })
})

// A host on this machine stands in for the web, so the test needs no network.
describe('a bundle of a deck with things from elsewhere', () => {
  const png = Buffer.from(PHOTO.split(',')[1], 'base64')
  let web, folder, origin
  before(async () => {
    web = createWebServer((req, res) => {
      if (req.url === '/foto.png') res.writeHead(200, { 'content-type': 'image/png' }).end(png)
      else if (req.url === '/script.js') res.writeHead(200, { 'content-type': 'text/javascript' }).end('')
      else res.writeHead(404).end()
    })
    await new Promise((done) => web.listen(0, '127.0.0.1', done))
    origin = `http://127.0.0.1:${web.address().port}`
    const photo = (img) => deck([slide('band-list', list()), slide('photo-panel', `${img}<p data-field="text">Een zin.</p>`)])
    folder = await project({
      'web.html': photo(`<img data-field="photo" src="${origin}/foto.png" alt="Een foto" />`),
      'srcset.html': photo('<img data-field="photo" src="foto.png" srcset="foto.png 1x, groot.png 2x" sizes="100vw" alt="Een foto" />'),
      'script.html': GOOD.replace('</head>', `<script src="${origin}/script.js"></script></head>`),
      'foto.png': png,
      'groot.png': png,
    })
  })
  after(async () => {
    await new Promise((done) => web.close(done))
    await folder.remove()
  })
  const bundled = (name) => readFile(join(folder.dir, `out/${name}.html`), 'utf8')

  it('takes in a photo from the web', async () => {
    const { code, stdout } = await run(folder.dir, 'bundle', 'web')
    assert.deepEqual([code, stdout], [0, 'out/web.html\n'])
    const html = await bundled('web')
    assert.deepEqual([html.includes(PHOTO.split(',')[1]), html.includes(origin)], [true, false])
  })

  // The bundle takes the photo the deck checks, its src; the others would point outside.
  it('leaves out srcset and sizes', async () => {
    const { code, stdout } = await run(folder.dir, 'bundle', 'srcset')
    assert.deepEqual([code, stdout], [0, 'out/srcset.html\n'])
    assert.equal(/srcset|sizes=|groot\.png/.test(await bundled('srcset')), false)
  })

  it('writes nothing while the deck still refers to something it cannot take in', async () => {
    const { code, stdout } = await run(folder.dir, 'bundle', 'script')
    assert.deepEqual([code, stdout], [1, `script.html: geen bundel, verwijst nog naar ${origin}/script.js\n`])
    assert.equal(existsSync(join(folder.dir, 'out/script.html')), false)
  })
})

describe('the server', () => {
  let server
  before(async () => (server = await serve(0)))
  after(() => new Promise((done) => server.close(done)))

  // fetch tidies a path before it sends it; this sends it as written.
  const status = (path, headers = {}) =>
    new Promise((done, fail) => {
      request({ host: '127.0.0.1', port: server.address().port, path, headers }, (response) => done(response.resume().statusCode)).on('error', fail).end()
    })

  it('serves the project, the package and its Lintje', async () => {
    assert.deepEqual(
      await Promise.all(['/package.json', '/node_modules/@lintje/slides/src/slides.js', '/node_modules/lintje/package.json'].map(status)),
      [200, 200, 200],
    )
  })

  // A slash written as %2f is no step in the URL, and becomes one once the path is decoded.
  it('serves nothing outside them', async () => {
    const up = '/..%2f'.repeat(repo.split('/').length)
    assert.equal(existsSync('/etc/hosts'), true)
    assert.deepEqual(await Promise.all([`${up}etc/hosts`, `/node_modules/lintje${up}etc/hosts`, '/weg.html'].map(status)), [404, 404, 404])
  })

  it('answers a broken %-code with 404, and keeps serving', async () => {
    assert.deepEqual(await Promise.all(['/%E0', '/package%E0.json', '/package.json'].map((path) => status(path))), [404, 404, 200])
  })

  it('serves no dotfiles', async () => {
    assert.equal(existsSync(join(repo, '.gitignore')), true)
    assert.deepEqual(await Promise.all(['/.gitignore', '/test/../.gitignore', '/.git/HEAD'].map((path) => status(path))), [404, 404, 404])
  })

  // DNS rebinding: a website that points its own name at 127.0.0.1 sends its name as the Host.
  it('refuses another Host', async () => {
    const { port } = server.address()
    assert.deepEqual(
      await Promise.all([`localhost:${port}`, `example.com:${port}`, '127.0.0.1'].map((host) => status('/package.json', { host }))),
      [200, 403, 403],
    )
  })
})

// lintje-slides serve as a process of its own, stopped by the test that starts it.
function serveIn(cwd, env = {}) {
  const child = spawn(process.execPath, [join(repo, 'bin/lintje-slides.mjs'), 'serve'], { cwd, env: { ...process.env, PORT: '0', ...env } })
  const output = new Promise((done) => {
    let text = ''
    child.stdout.on('data', (chunk) => {
      text += chunk
      if (text.includes('\n')) done(text)
    })
    child.on('exit', () => done(text))
  })
  return { child, output }
}

describe('lintje-slides serve', () => {
  it('starts in a folder without a deck', async () => {
    const folder = await project({ 'leeg.txt': '' })
    const { child, output } = serveIn(folder.dir)
    const line = (await output).trimEnd()
    child.kill()
    await folder.remove()
    assert.match(line, /^nog geen deck; de server serveert deze map op http:\/\/127\.0\.0\.1:\d+\/$/)
  })

  it('follows no symlink out of the project', async () => {
    const folder = await project({ 'goed.html': GOOD, 'foto.png': Buffer.from(PHOTO.split(',')[1], 'base64') })
    await symlink('/etc/hosts', join(folder.dir, 'hosts.txt'))
    await symlink(join(folder.dir, 'foto.png'), join(folder.dir, 'ook-foto.png'))
    const { child, output } = serveIn(folder.dir)
    const origin = /http:\/\/[^/]+/.exec(await output)[0]
    const codes = await Promise.all(['/hosts.txt', '/ook-foto.png', '/goed.html'].map(async (path) => (await fetch(origin + path)).status))
    child.kill()
    await folder.remove()
    assert.deepEqual(codes, [404, 200, 200])
  })

  it('says so when PORT is no number', async () => {
    const folder = await project({ 'goed.html': GOOD })
    const { code, stderr } = await new Promise((done) =>
      execFile(process.execPath, [join(repo, 'bin/lintje-slides.mjs'), 'serve'], { cwd: folder.dir, env: { ...process.env, PORT: 'vijf' } }, (error, stdout, stderr) =>
        done({ code: error?.code ?? 0, stderr }),
      ),
    )
    await folder.remove()
    assert.deepEqual([code, stderr], [1, 'PORT moet een getal tot 65535 zijn, niet vijf\n'])
  })

  it('says so when the port is taken', async () => {
    const taken = await serve(0)
    const port = String(taken.address().port)
    const folder = await project({ 'goed.html': GOOD })
    const { child, output } = serveIn(folder.dir, { PORT: port })
    let stderr = ''
    child.stderr.on('data', (chunk) => (stderr += chunk))
    const code = await new Promise((done) => child.on('exit', done))
    await output
    await new Promise((done) => taken.close(done))
    await folder.remove()
    assert.deepEqual([code, stderr], [1, `poort ${port} is bezet; kies een andere met PORT=…\n`])
  })
})

// Two decks of one name, and a photo whose name has a % in it.
describe('decks of the same name', () => {
  let folder
  before(async () => (folder = await project({ 'a/dup.html': GOOD, 'b/dup.html': GOOD })))
  after(() => folder.remove())

  it('takes none of them by the name alone', async () => {
    const { code, stderr } = await run(folder.dir, 'check', 'dup')
    assert.deepEqual([code, stderr], [1, 'meer decks heten dup.html: a/dup.html, b/dup.html; geef het pad\n'])
  })

  it('write their images apart', async () => {
    const { code, stdout } = await run(folder.dir, 'check', '--images')
    assert.deepEqual([code, stdout.trimEnd().split('\n')], [0, ["a/dup.html: 2 dia's, in orde", '  beelden in out/a-dup/', "b/dup.html: 2 dia's, in orde", '  beelden in out/b-dup/']])
    assert.deepEqual(await Promise.all(['out/a-dup', 'out/b-dup'].map((dir) => readdir(join(folder.dir, dir)))), [['01.png', '02.png'], ['01.png', '02.png']])
  })

  it('write apart, also when one runs alone', async () => {
    const { code, stdout } = await run(folder.dir, 'pdf', 'a/dup.html')
    assert.deepEqual([code, stdout], [0, 'out/a-dup.pdf\n'])
  })
})

describe('a photo with a % in its name', () => {
  it('loads, and the check goes on', async () => {
    const photo = `<img data-field="photo" src="groei 50%.png" alt="Een foto" /><p data-field="text">Een zin.</p>`
    const folder = await project({ 'foto.html': deck([slide('band-list', list()), slide('photo-panel', photo)]), 'groei 50%.png': Buffer.from(PHOTO.split(',')[1], 'base64') })
    const { code, stdout, stderr } = await run(folder.dir, 'check')
    await folder.remove()
    assert.deepEqual([code, stdout, stderr], [0, "foto.html: 2 dia's, in orde\n", ''])
  })
})

// A host that takes the connection and never answers: the page waits until Playwright gives up.
describe('a photo on a host that does not answer', () => {
  it('fails that deck and checks the next', { timeout: 90000 }, async () => {
    const sockets = new Set()
    const host = createServer((socket) => sockets.add(socket))
    await new Promise((done) => host.listen(0, '127.0.0.1', done))
    const url = `http://127.0.0.1:${host.address().port}/foto.png`
    const photo = `<img data-field="photo" src="${url}" alt="Een foto" /><p data-field="text">Een zin.</p>`
    const folder = await project({ 'a.html': deck([slide('band-list', list()), slide('photo-panel', photo)]), 'b.html': GOOD })
    const { code, stdout, stderr } = await run(folder.dir, 'check')
    for (const socket of sockets) socket.destroy()
    host.close()
    await folder.remove()
    assert.deepEqual([code, stdout, stderr], [1, "b.html: 2 dia's, in orde\n", `a.html: laadt niet binnen 30 s; wacht nog op ${url}\n`])
  })
})

// Without its Chromium the command names the line that installs the one it loads.
describe('without Chromium', () => {
  const noBrowsers = async (cwd, ...args) => {
    const browsers = await mkdtemp(join(tmpdir(), 'lintje-slides-browsers-'))
    return new Promise((done) =>
      execFile(process.execPath, [join(repo, 'bin/lintje-slides.mjs'), ...args], { cwd, env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsers } }, (error, stdout, stderr) =>
        done({ code: error?.code ?? 0, stderr }),
      ),
    )
  }

  it('says npx playwright where the project loads the same Playwright', async () => {
    const { code, stderr } = await noBrowsers(repo, 'check', 'examples/sneller-beslissen.html')
    assert.equal(code, 1)
    assert.match(stderr, /^Chromium start niet \(.*\); eenmalig: npx playwright install chromium\n$/)
  })

  it('names its own Playwright where the project has another', async () => {
    const folder = await project({ 'goed.html': GOOD, 'node_modules/playwright/package.json': '{ "name": "playwright", "version": "1.0.0" }' })
    const { code, stderr } = await noBrowsers(folder.dir, 'check')
    await folder.remove()
    assert.equal(code, 1)
    assert.match(stderr, new RegExp(`; eenmalig: node ${join(repo, 'node_modules/playwright/cli.js').replaceAll('/', '\\/')} install chromium\\n$`))
  })
})
