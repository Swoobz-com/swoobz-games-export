// Refined product-reactive check: diff each CONSOLE SURFACE separately, so the
// room visible through the column's GAPS (which is the reactive glow channel by
// design) cannot be counted as a skeleton change. Reports, per surface, the
// changed-pixel count and the bounding box of the change.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-inkhw/tierdiff'
fs.mkdirSync(OUT, { recursive: true })
const TIERS = [['easy', 'TIDE'], ['medium', 'STORM'], ['hard', 'OBSIDIAN']]
const SURFACES = [
  ['id', '.vend-card-id'],
  ['machine', '.vend-controls .vend-card:nth-of-type(2)'],
  ['cta', '.vend-cta'],
  ['cutscene', '.vend-controls > div > button'],
  ['price', '.vend-controls .vend-card:nth-of-type(5)'],
  ['packs', '.vend-controls .vend-card:nth-of-type(6)'],
]
const diff = (a, b) => {
  const A = PNG.sync.read(fs.readFileSync(a)); const B = PNG.sync.read(fs.readFileSync(b))
  if (A.width !== B.width || A.height !== B.height) return { err: `size ${A.width}x${A.height} vs ${B.width}x${B.height}` }
  let n = 0; let box = null
  for (let y = 0; y < A.height; y++) for (let x = 0; x < A.width; x++) {
    const i = (y * A.width + x) * 4
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]))
    if (d > 8) { n++; box = box ? { x0: Math.min(box.x0, x), y0: Math.min(box.y0, y), x1: Math.max(box.x1, x), y1: Math.max(box.y1, y) } : { x0: x, y0: y, x1: x, y1: y } }
  }
  return { w: A.width, h: A.height, changed: n, pct: ((n / (A.width * A.height)) * 100).toFixed(2), box }
}
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 3600))
  for (const [t, name] of TIERS) {
    await page.evaluate((T) => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim().toUpperCase().startsWith(T)); if (b) b.click() }, t.toUpperCase())
    await new Promise((r) => setTimeout(r, 1500))
    for (const [key, sel] of SURFACES) {
      const el = await page.$(sel)
      if (!el) { console.log(`  ! missing ${key} (${sel})`); continue }
      await el.screenshot({ path: `${OUT}/${key}-${name}.png` })
    }
  }
  for (const [key] of SURFACES) {
    console.log(`\n--- ${key} ---`)
    for (const [a, b] of [['TIDE', 'STORM'], ['STORM', 'OBSIDIAN'], ['TIDE', 'OBSIDIAN']]) {
      try { console.log(`  ${a} vs ${b}:`, JSON.stringify(diff(`${OUT}/${key}-${a}.png`, `${OUT}/${key}-${b}.png`))) }
      catch (e) { console.log(`  ${a} vs ${b}: ${e.message}`) }
    }
  }
  await page.close()
} finally { await browser.close() }
