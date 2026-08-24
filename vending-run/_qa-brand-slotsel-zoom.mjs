import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const OUT = './shots-brand-slotsel-desktop'
fs.mkdirSync(OUT, { recursive: true })
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--window-size=1280,900'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 3 })
  await page.goto('http://localhost:5299', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 1500))
  async function clickSlot(code) {
    return page.evaluate((code) => {
      const btn = Array.from(document.querySelectorAll('button[aria-label^="Select slot "]'))
        .find((b) => b.getAttribute('aria-label') === `Select slot ${code}`)
      if (btn) { btn.click(); return true }
      return false
    }, code)
  }
  await clickSlot('A1')
  await new Promise((r) => setTimeout(r, 900))
  await page.screenshot({ path: `${OUT}/zoom-A1.png`, clip: { x: 275, y: 140, width: 110, height: 130 } })
} finally { await browser.close() }
