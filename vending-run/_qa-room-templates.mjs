// AUTOMAT: capture each room template live behind the game.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-room-templates'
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
  await page.goto('http://localhost:5283/', { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(800)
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
  for (const [label, file] of [
    ['OFF', '0-off'],
    ['WALL', '1-wall'],
    ['HALL', '2-hall'],
    ['VOID', '3-void'],
    ['ARCHIVE', '4-archive'],
  ]) {
    if (!(await clickExact(label))) throw new Error(`chip ${label} not found`)
    await sleep(900)
    await page.screenshot({ path: `${OUT}/${file}.png` })
  }
  console.log('DONE')
} finally {
  await browser.close()
}
