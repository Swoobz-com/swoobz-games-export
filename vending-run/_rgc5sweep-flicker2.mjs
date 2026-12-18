// RG-C5 sweep v2: install the sampler via evaluateOnNewDocument so it starts
// at navigation start (document_start), catching the true opening window from
// t=0 instead of missing it behind goto()'s network-idle wait.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()

  await page.evaluateOnNewDocument(() => {
    window.__t0 = performance.now()
    window.__samples = []
    function tick() {
      const now = performance.now() - window.__t0
      const root = document.querySelector('.vend-root') || document.documentElement
      const v = getComputedStyle(root).getPropertyValue('--vend-tl').trim()
      window.__samples.push([Math.round(now), v])
      if (now < 26000) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })

  await page.goto(URL, { waitUntil: 'load' })
  await new Promise((r) => setTimeout(r, 27000))

  const samples = await page.evaluate(() => window.__samples)
  fs.writeFileSync('_rgc5sweep-tl-samples2.json', JSON.stringify(samples))

  const parsed = samples.map(([t, v]) => [t, v === '' ? 1 : parseFloat(v)])
  let maxStep = 0
  for (let i = 1; i < parsed.length; i++) {
    const d = Math.abs(parsed[i][1] - parsed[i - 1][1])
    if (d > maxStep) maxStep = d
  }
  let lastDir = 0
  const reversalTimes = []
  for (let i = 1; i < parsed.length; i++) {
    const d = parsed[i][1] - parsed[i - 1][1]
    if (Math.abs(d) < 0.0005) continue
    const dir = d > 0 ? 1 : -1
    if (lastDir !== 0 && dir !== lastDir) reversalTimes.push(parsed[i][0])
    lastDir = dir
  }
  let maxReversalsPerSec = 0
  for (const t of reversalTimes) {
    const count = reversalTimes.filter((t2) => t2 >= t && t2 < t + 1000).length
    if (count > maxReversalsPerSec) maxReversalsPerSec = count
  }

  console.log('total samples', parsed.length)
  console.log('first 20 samples', parsed.slice(0, 20))
  console.log('samples 0-3200ms', parsed.filter((p) => p[0] <= 3200))
  console.log('max single-step amplitude (whole run)', maxStep.toFixed(4))
  console.log('reversal count total', reversalTimes.length)
  console.log('reversal times', reversalTimes)
  console.log('max reversals in any 1s window', maxReversalsPerSec)
  console.log('min value', Math.min(...parsed.map((p) => p[1])).toFixed(4))
  console.log('max value', Math.max(...parsed.map((p) => p[1])).toFixed(4))

  await browser.close()
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
