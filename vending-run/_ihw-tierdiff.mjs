// PRODUCT-REACTIVE self-check (skill product-reactive-ui): at REST, the three
// machines must share a PIXEL-FIXED skeleton; only accents / glow may differ.
// Diffs the console column and the whole frame, TIDE vs STORM vs OBSIDIAN.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-inkhw'
const TIERS = [['easy', 'TIDE'], ['medium', 'STORM'], ['hard', 'OBSIDIAN']]

const shoot = async (page, tier, file, clip) => {
  await page.evaluate((t) => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim().toUpperCase().startsWith(t))
    if (btn) btn.click()
  }, tier.toUpperCase())
  await new Promise((r) => setTimeout(r, 1400))
  await page.screenshot({ path: file, ...(clip ? { clip } : {}) })
}

const diff = (a, b) => {
  const A = PNG.sync.read(fs.readFileSync(a))
  const B = PNG.sync.read(fs.readFileSync(b))
  if (A.width !== B.width || A.height !== B.height) return { err: 'size mismatch' }
  let n = 0
  let box = null
  const cols = new Set()
  for (let y = 0; y < A.height; y++) {
    for (let x = 0; x < A.width; x++) {
      const i = (y * A.width + x) * 4
      const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]))
      if (d > 8) {
        n++
        cols.add(x)
        box = box ? { x0: Math.min(box.x0, x), y0: Math.min(box.y0, y), x1: Math.max(box.x1, x), y1: Math.max(box.y1, y) } : { x0: x, y0: y, x1: x, y1: y }
      }
    }
  }
  return { total: A.width * A.height, changed: n, pct: ((n / (A.width * A.height)) * 100).toFixed(3), box }
}

const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 3600))
  const col = await page.evaluate(() => { const b = document.querySelector('.vend-controls').getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) } })
  for (const [t, name] of TIERS) {
    await shoot(page, t, `${OUT}/tier-${name}-full.png`)
    await shoot(page, t, `${OUT}/tier-${name}-console.png`, col)
  }
  console.log('console column clip:', JSON.stringify(col))
  for (const [a, b] of [['TIDE', 'STORM'], ['STORM', 'OBSIDIAN'], ['TIDE', 'OBSIDIAN']]) {
    console.log(`\nCONSOLE ${a} vs ${b}:`, JSON.stringify(diff(`${OUT}/tier-${a}-console.png`, `${OUT}/tier-${b}-console.png`)))
    console.log(`FULL    ${a} vs ${b}:`, JSON.stringify(diff(`${OUT}/tier-${a}-full.png`, `${OUT}/tier-${b}-full.png`)))
  }
  await page.close()
} finally { await browser.close() }
