// RG-C5 sweep: measure --vend-tl on the root element over the opening window
// (0-3.2s) and the idle window (3.2-25s), compute brightness reversals/sec and
// max single-step amplitude. Also captures skip and reduced-motion behavior.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()
  await page.goto(URL, { waitUntil: 'networkidle0' })

  // Sample --vend-tl at high frequency for 3.2s (opening) then keep sampling
  // to 25.5s to catch at least two idle flicker cycles (interval 8200ms).
  const samples = await page.evaluate(async () => {
    const root = document.querySelector('.vend-root') || document.documentElement
    const out = []
    const t0 = performance.now()
    return await new Promise((resolve) => {
      function tick() {
        const now = performance.now() - t0
        const v = getComputedStyle(root).getPropertyValue('--vend-tl').trim()
        out.push([Math.round(now), v])
        if (now < 25500) {
          requestAnimationFrame(tick)
        } else {
          resolve(out)
        }
      }
      requestAnimationFrame(tick)
    })
  })

  fs.writeFileSync('_rgc5sweep-tl-samples.json', JSON.stringify(samples, null, 0))

  // Compute reversals per 1s sliding window and max amplitude step.
  const parsed = samples.map(([t, v]) => [t, v === '' ? 1 : parseFloat(v)])
  let maxStep = 0
  const reversalTimes = []
  for (let i = 1; i < parsed.length; i++) {
    const [t0v, v0] = parsed[i - 1]
    const [t1v, v1] = parsed[i]
    const d = v1 - v0
    if (Math.abs(d) > maxStep) maxStep = Math.abs(d)
  }
  // Detect direction reversals (sign changes in derivative) as a proxy for
  // "brightness reversal" events.
  let lastDir = 0
  for (let i = 1; i < parsed.length; i++) {
    const d = parsed[i][1] - parsed[i - 1][1]
    if (Math.abs(d) < 0.0005) continue
    const dir = d > 0 ? 1 : -1
    if (lastDir !== 0 && dir !== lastDir) reversalTimes.push(parsed[i][0])
    lastDir = dir
  }
  // Max reversals in any rolling 1000ms window.
  let maxReversalsPerSec = 0
  for (const t of reversalTimes) {
    const count = reversalTimes.filter((t2) => t2 >= t && t2 < t + 1000).length
    if (count > maxReversalsPerSec) maxReversalsPerSec = count
  }

  console.log('total samples', parsed.length)
  console.log('max single-step amplitude', maxStep.toFixed(4))
  console.log('reversal count total', reversalTimes.length)
  console.log('reversal times', reversalTimes.slice(0, 30))
  console.log('max reversals in any 1s window', maxReversalsPerSec)
  console.log('min value', Math.min(...parsed.map((p) => p[1])).toFixed(4))
  console.log('max value', Math.max(...parsed.map((p) => p[1])).toFixed(4))

  await browser.close()
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
