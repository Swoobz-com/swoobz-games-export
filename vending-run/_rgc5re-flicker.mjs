import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = process.argv[2] || 'http://localhost:5298'
const REDUCED = process.argv[3] === 'reduced'
const DURATION_MS = 11200

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  if (REDUCED) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.evaluateOnNewDocument(() => {
    window.__tl = []
    window.__t0 = 0
    const raf0 = window.requestAnimationFrame.bind(window)
    function sample() {
      const root = document.querySelector('.vend-root') || document.documentElement
      const v = getComputedStyle(root).getPropertyValue('--vend-tl').trim()
      const now = performance.now()
      if (!window.__t0) window.__t0 = now
      window.__tl.push({ t: now - window.__t0, v: v === '' ? null : Number(v) })
      if (window.__tl.length < 8000) raf0(sample)
    }
    raf0(sample)
  })
  await page.goto(URL, { waitUntil: 'load' })
  await new Promise((r) => setTimeout(r, DURATION_MS))
  const data = await page.evaluate(() => window.__tl)
  await browser.close()

  const pts = data.filter((p) => p.v !== null)
  // dips relative to 1
  let maxDip = 0
  const reversals = []
  let lastDir = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const dip = 1 - b.v
    if (dip > maxDip) maxDip = dip
    const dir = Math.sign(b.v - a.v)
    if (dir !== 0) {
      if (lastDir !== 0 && dir !== lastDir) reversals.push(b.t)
      lastDir = dir
    }
  }
  let maxReversalsIn1s = 0
  for (const r of reversals) {
    const c = reversals.filter((x) => x >= r && x < r + 1000).length
    if (c > maxReversalsIn1s) maxReversalsIn1s = c
  }
  console.log(JSON.stringify({
    mode: REDUCED ? 'reduced-motion' : 'normal',
    samples: pts.length,
    maxDip: Number(maxDip.toFixed(4)),
    reversalCount: reversals.length,
    maxReversalsIn1s,
    reversalTimes: reversals.map((t) => Number(t.toFixed(1))),
    allValuesAreOne: pts.every((p) => p.v === 1),
  }, null, 2))
}

run().catch((e) => { console.error(e); process.exit(1) })
