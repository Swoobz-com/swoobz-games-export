// AUTOMAT: single-mode panel + mid-vend SKIP button.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-skip'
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
  await page.screenshot({ path: `${OUT}/1-panel.png` })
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
  // Set 10 packs via the dropdown.
  await page.evaluate(() => {
    const sel = [...document.querySelectorAll('select')].find((s) =>
      s.getAttribute('aria-label') === 'Packs this vend',
    )
    if (sel) {
      sel.value = '10'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await sleep(200)
  await clickPrefix('VEND 10 PACK')
  // Let ~3 packs vend, then SKIP.
  await sleep(2800)
  await page.screenshot({ path: `${OUT}/2-mid-vend.png` })
  const skipped = await clickPrefix('SKIP')
  await sleep(400)
  await page.screenshot({ path: `${OUT}/3-just-skipped.png` })
  await sleep(900)
  const txt = await page.evaluate(() => document.body.innerText)
  await page.screenshot({ path: `${OUT}/4-settled.png` })
  console.log(JSON.stringify({ skipped, settled: txt.includes('TRAY SERVED'), errors: errors.length }))
} finally {
  await browser.close()
}
