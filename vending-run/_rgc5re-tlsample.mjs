import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = process.argv[2] || 'http://localhost:5298'
const W = Number(process.argv[3] || 1440)
const H = Number(process.argv[4] || 900)
const LABEL = process.argv[5] || 'run'
const MODE = process.argv[6] || 'cold' // cold | warm

function analyze(data) {
  const pts = data.filter((p) => p.v !== null)
  let maxStep = 0
  let maxStepAt = null
  let maxFrameGap = 0
  const reversals = []
  let lastDir = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    const dv = Math.abs(b.v - a.v)
    if (dv > maxStep) { maxStep = dv; maxStepAt = { from: a, to: b } }
    const dt = b.t - a.t
    if (dt > maxFrameGap) maxFrameGap = dt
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
  let minSpacing = Infinity
  for (let i = 1; i < reversals.length; i++) {
    const s = reversals[i] - reversals[i - 1]
    if (s < minSpacing) minSpacing = s
  }
  return {
    samples: pts.length,
    maxStep: Number(maxStep.toFixed(4)),
    maxStepAt,
    maxFrameGap: Number(maxFrameGap.toFixed(1)),
    reversalCount: reversals.length,
    reversalTimes: reversals.map((t) => Number(t.toFixed(1))),
    maxReversalsIn1s,
    minReversalSpacing: minSpacing === Infinity ? null : Number(minSpacing.toFixed(1)),
    firstVal: pts[0],
    lastVal: pts[pts.length - 1],
  }
}

async function injectSampler(page) {
  await page.evaluateOnNewDocument(() => {
    window.__tl = []
    window.__t0 = 0
    const raf0 = window.requestAnimationFrame.bind(window)
    function sample() {
      const root = document.querySelector('.vend-root') || document.documentElement
      const cs = getComputedStyle(root)
      const v = cs.getPropertyValue('--vend-tl').trim()
      const now = performance.now()
      if (!window.__t0) window.__t0 = now
      window.__tl.push({ t: now - window.__t0, v: v === '' ? null : Number(v) })
      if (window.__tl.length < 3000) raf0(sample)
    }
    raf0(sample)
  })
}

async function measure(page) {
  const start = Date.now()
  await page.goto(URL, { waitUntil: 'load' })
  const loadMs = Date.now() - start
  await new Promise((r) => setTimeout(r, 3500))
  const data = await page.evaluate(() => window.__tl)
  return { loadMs, data }
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
  const page = await browser.newPage()
  await page.setViewport({ width: W, height: H })
  await injectSampler(page)
  if (MODE === 'warm') {
    // warm the cache with a throwaway load first
    await page.goto(URL, { waitUntil: 'load' })
    await new Promise((r) => setTimeout(r, 2500))
  }
  const { loadMs, data } = await measure(page)
  const result = analyze(data)
  console.log(JSON.stringify({ label: LABEL, viewport: `${W}x${H}`, mode: MODE, loadMs, ...result }, null, 2))
  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
