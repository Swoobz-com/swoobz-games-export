// AUTOMAT: spoiler-free vend rail + tap-to-continue after reveal.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-rip5'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--window-size=1440,1100'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('http://localhost:5283/', { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(1000)
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND 3 PACK'),
    )
    el?.click()
  })
  // Mid-vend: rail must show ? chips, no TRAY amount.
  await sleep(2200)
  await page.screenshot({ path: `${OUT}/1-vend-hidden.png`, clip: { x: 267, y: 600, width: 560, height: 260 } })
  // Vend done (3×820+1000 ≈ 3.5s) + full cutscene (~4.4s) → revealed spread waits.
  await sleep(6500)
  await page.screenshot({ path: `${OUT}/2-revealed-waiting.png`, clip: { x: 267, y: 0, width: 560, height: 820 } })
  // It must STILL be waiting 3s later (no auto-advance).
  await sleep(3000)
  const stillWaiting = await page.evaluate(() => document.body.innerText.includes('TAP TO CONTINUE'))
  // Click → receipt.
  await page.mouse.click(547, 400)
  await sleep(600)
  const txt = await page.evaluate(() => document.body.innerText)
  await page.screenshot({ path: `${OUT}/3-receipt.png`, clip: { x: 267, y: 0, width: 560, height: 820 } })
  console.log(JSON.stringify({ stillWaiting, receipt: txt.includes('TRAY SERVED'), errors: errors.length }))
} finally {
  await browser.close()
}
