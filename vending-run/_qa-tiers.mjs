// AUTOMAT: tier turntable — three machines, switch animation, rooms.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-tiers'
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

  await page.screenshot({ path: `${OUT}/1-easy.png` })
  // Switch to HARD via mode button; catch mid-swing + settled.
  await clickExact('HARD')
  await sleep(120)
  await page.screenshot({ path: `${OUT}/2-swing-mid.png` })
  await sleep(700)
  await page.screenshot({ path: `${OUT}/3-hard.png` })
  // Arrow key LEFT → MEDIUM.
  await page.keyboard.press('ArrowLeft')
  await sleep(800)
  await page.screenshot({ path: `${OUT}/4-medium.png` })
  // Rooms on the medium machine.
  await clickExact('ARCADE')
  await sleep(600)
  await page.screenshot({ path: `${OUT}/5-room-arcade.png` })
  await clickExact('STREET')
  await sleep(600)
  await page.screenshot({ path: `${OUT}/6-room-street.png` })
  fs.writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || '(none)')
  console.log('DONE. errors:', errors.length)
} finally {
  await browser.close()
}
