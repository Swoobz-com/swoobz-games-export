// AUTOMAT: 10-pack vend — verify the packs STACK UP in the bay.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-pile'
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
  await sleep(900)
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
  await clickExact('10 · MAX')
  await sleep(200)
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND 10 PACK'),
    )
    el?.click()
  })
  // 10 packs at 820ms cadence: pile at ~2.5s (3 packs), ~5s (6), ~8.3s (10),
  // settled ~10.5s.
  for (const [at, name] of [
    [2600, 'pile-3'],
    [5100, 'pile-6'],
    [8400, 'pile-10'],
  ]) {
    await sleep(at === 2600 ? 2600 : at === 5100 ? 2500 : 3300)
    await page.screenshot({
      path: `${OUT}/${name}.png`,
      clip: { x: 267, y: 540, width: 560, height: 280 },
    })
  }
  await sleep(2400)
  await page.screenshot({ path: `${OUT}/settled-full.png` })
  console.log('DONE')
} finally {
  await browser.close()
}
