// AUTOMAT: dense frames through ONE pack drop (machnicsdrop-style path check).
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-drop-phases'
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
  await clickExact('1')
  await sleep(200)
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND 1 PACK'),
    )
    el?.click()
  })
  // Drop starts after the provider's first VEND_STEP (820ms). Landing at
  // 820+760. Sample every 110ms from 850 to 2300.
  const t0 = Date.now()
  let i = 0
  for (let target = 850; target <= 2300; target += 110) {
    const wait = target - (Date.now() - t0)
    if (wait > 0) await sleep(wait)
    await page.screenshot({
      path: `${OUT}/p-${String(i++).padStart(2, '0')}.png`,
      clip: { x: 267, y: 0, width: 560, height: 820 },
    })
  }
  console.log('DONE', i, 'frames')
} finally {
  await browser.close()
}
