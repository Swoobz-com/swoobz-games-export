// AUTOMAT: help overlay — open via ?, capture desktop + mobile, close via scrim.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-help'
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
  await sleep(900)
  const openHelp = () =>
    page.evaluate(() => {
      const el = [...document.querySelectorAll('button')].find(
        (b) => b.getAttribute('aria-label') === 'How it works',
      )
      el?.click()
      return !!el
    })
  await openHelp()
  await sleep(400)
  await page.screenshot({ path: `${OUT}/1-desktop.png` })
  // Close via scrim click (far corner).
  await page.mouse.click(60, 60)
  await sleep(300)
  const closed = await page.evaluate(() => !document.body.innerText.includes('The machines'))
  // Mobile.
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 })
  await sleep(400)
  await openHelp()
  await sleep(400)
  await page.screenshot({ path: `${OUT}/2-mobile.png` })
  console.log(JSON.stringify({ closedByScrim: closed, errors: errors.length }))
} finally {
  await browser.close()
}
