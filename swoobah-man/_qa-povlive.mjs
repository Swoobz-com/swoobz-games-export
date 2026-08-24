/* POVLIVE — the camera in a REAL browser, on the REAL page. Not part of the
 * build.
 *
 * validate.mjs drives the render against a stubbed 2D context and therefore
 * never takes the CACHED floor path (no `document`, so `surface()` returns
 * null). This does: it opens index.html in Chrome, collects console and page
 * errors, and renders the one frame the occlusion arithmetic says is the worst
 * case — the player standing in a HORIZONTAL corridor, i.e. with a wall one row
 * south of him.
 *
 * `_qa-povocclude.mjs` says 59.6% of the open board is hidden behind the
 * extrusion and that a body in an east-west corridor is 100% hidden. This is
 * the picture of that number. Look at it before arguing with it.
 *
 * Usage: node _qa-povlive.mjs   ->  shots-pov/live-horizontal.png
 */
import puppeteer from 'puppeteer-core'
import { readFile } from 'node:fs/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(fileURLToPath(import.meta.url))
const OUT = join(ROOT, 'shots-pov')
const PORT = Number(process.argv[2] || 5241)
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' }
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname)
    if (rel === '/') rel = '/index.html'
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''))
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return }
    const b = await readFile(f)
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' })
    res.end(b)
  } catch { res.writeHead(404).end('no') }
}).listen(PORT)

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
})
const page = await browser.newPage()
const errs = []
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' })
await new Promise((r) => setTimeout(r, 900))

const shot = await page.evaluate(() => {
  const G = window.SwoobahGame, M = window.SwoobahMaze
  const cv = document.querySelector('canvas')
  const s = G.state()
  s.paused = true
  s.round.phase = { kind: 'active' }
  s.phase = 'play'
  /* the worst case: an open tile with stone both north and south of it, which
   * is every tile of every east-west corridor on this board */
  let spot = null
  for (let c = 6; c < 22 && spot === null; c++) {
    if (!M.isWall(s.grid, c, 9) && M.isWall(s.grid, c, 8) && M.isWall(s.grid, c, 10)) spot = c
  }
  if (spot !== null) {
    s.player.col = spot; s.player.row = 9
    s.player.x = spot * 8 + 4; s.player.y = 9 * 8 + 4
    s.player.dir = 'right'
  }
  G.render(s)
  return { png: cv.toDataURL('image/png'), spot }
})
mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'live-horizontal.png'), Buffer.from(shot.png.split(',')[1], 'base64'))
await browser.close(); server.close()
console.log(`\n  player parked at col ${shot.spot}, row 9 (stone at rows 8 and 10)`)
console.log(`  wrote shots-pov/live-horizontal.png`)
console.log(`  console/page errors: ${errs.length ? '\n    ' + errs.join('\n    ') : 'none'}\n`)
