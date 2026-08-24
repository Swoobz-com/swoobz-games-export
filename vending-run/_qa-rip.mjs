// AUTOMAT: pack-rip cutscene — dense frames through one rip cycle.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-rip'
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
  const clickPrefix = async (t) =>
    page.evaluate((needle) => {
      const el = [...document.querySelectorAll('button')].find((b) =>
        b.textContent.replace(/\s+/g, ' ').trim().startsWith(needle),
      )
      if (el) {
        el.click()
        return true
      }
      return false
    }, t)
  // Vend 3 packs, skip the vend, land in the cutscene.
  await clickPrefix('VEND 3 PACK')
  await sleep(1200)
  await clickPrefix('SKIP · SHOW ALL PACKS')
  await sleep(900) // settle hold
  // Cutscene frames: enter(550) → tear(520) → reveal(750) → hold(950)
  for (let i = 0; i < 10; i++) {
    await page.screenshot({
      path: `${OUT}/r-${String(i).padStart(2, '0')}.png`,
      clip: { x: 267, y: 0, width: 560, height: 820 },
    })
    await sleep(300)
  }
  // Skip to summary.
  await clickPrefix('SKIP · SHOW RESULT')
  await sleep(500)
  await page.screenshot({ path: `${OUT}/r-summary.png` })
  fs.writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || '(none)')
  console.log('DONE. errors:', errors.length)
} finally {
  await browser.close()
}
