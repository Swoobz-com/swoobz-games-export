// AUTOMAT: SIMPLE vs ADVANCED panel + 20-pack MAX vend.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-modes'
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
  const clickExact = async (t) =>
    page.evaluate((needle) => {
      const el = [...document.querySelectorAll('button')].find(
        (b) => b.textContent.replace(/\s+/g, ' ').trim() === needle,
      )
      if (el) {
        el.click()
        return true
      }
      return false
    }, t)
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

  await page.screenshot({ path: `${OUT}/1-simple.png` })
  await clickExact('ADVANCED')
  await sleep(300)
  await page.screenshot({ path: `${OUT}/2-advanced.png` })
  // Instant pace, then back to simple, 20-pack MAX vend.
  await clickPrefix('PACE ·')
  await sleep(150)
  await clickExact('SIMPLE')
  await sleep(200)
  await clickExact('20 · MAX')
  await sleep(200)
  await clickPrefix('VEND 20 PACK')
  await sleep(1800)
  await page.screenshot({ path: `${OUT}/3-vend20-settled.png` })
  fs.writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || '(none)')
  console.log('DONE. errors:', errors.length)
} finally {
  await browser.close()
}
