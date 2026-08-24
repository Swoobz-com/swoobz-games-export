/* RONIN machine live probe: arm ronin → buy 3× $50 packs → rip → receipt →
 * enlist → mythical preview → prizes → barracks. Screenshots to shots-ronin/. */
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core')
import fs from 'fs'

const OUT = new URL('./shots-ronin/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const clickByText = async (page, txt) =>
  page.evaluate((t) => {
    const btns = [...document.querySelectorAll('button')]
    // exact (trimmed) match wins; contains-match is the fallback
    const b =
      btns.find((x) => (x.textContent || '').trim() === t) ||
      btns.find((x) => (x.textContent || '').includes(t))
    if (b) {
      b.click()
      return true
    }
    return false
  }, txt)

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
})
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 960 })
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))
page.on('requestfailed', (r) => errors.push('REQFAIL ' + r.url()))

await page.goto('http://localhost:5296/', { waitUntil: 'networkidle0' })
await sleep(800)
await page.screenshot({ path: OUT + 'f1-idle-easy.png' })
const bal0 = await page.evaluate(() => {
  const spans = [...document.querySelectorAll('span')]
  const i = spans.findIndex((s) => s.textContent === 'BALANCE')
  return i >= 0 ? spans[i + 1]?.textContent : null
})

await clickByText(page, 'RONIN')
await sleep(1100)
await page.screenshot({ path: OUT + 'f2-ronin-armed.png' })

// arm the $50 price row, then vend (packCount defaults to 3)
await clickByText(page, '50.00')
await sleep(200)
await clickByText(page, 'VEND 3 PACK')
await sleep(1500)
await page.screenshot({ path: OUT + 'f3-vending.png' })
await sleep(820 * 2 + 1400) // remaining packs + settle hold
await sleep(2600) // rip enter + tear
await page.screenshot({ path: OUT + 'f4-rip.png' })
await sleep(2600) // spread + flips
await page.screenshot({ path: OUT + 'f5-cards.png' })
await clickByText(page, 'SKIP · SHOW RESULT')
await sleep(600)
await page.screenshot({ path: OUT + 'f6-receipt.png' })
const verifyLine = await page.evaluate(() => {
  const s = [...document.querySelectorAll('summary')].map((x) => x.textContent)
  return s.join(' | ')
})
const bal1 = await page.evaluate(() => {
  const spans = [...document.querySelectorAll('span')]
  const i = spans.findIndex((s) => s.textContent === 'BALANCE')
  return i >= 0 ? spans[i + 1]?.textContent : null
})
await clickByText(page, 'ENLIST ALL')
await sleep(600)

// mythical preview
await clickByText(page, 'MYTHICAL')
await sleep(5600) // full rip
await page.screenshot({ path: OUT + 'f7-preview-mythical.png' })
await clickByText(page, 'SKIP · SHOW RESULT')
await sleep(500)
await clickByText(page, 'CLOSE PREVIEW')
await sleep(400)
const balAfterPreview = await page.evaluate(() => {
  const spans = [...document.querySelectorAll('span')]
  const i = spans.findIndex((s) => s.textContent === 'BALANCE')
  return i >= 0 ? spans[i + 1]?.textContent : null
})

await clickByText(page, 'WHAT YOU CAN WIN')
await sleep(900)
await page.screenshot({ path: OUT + 'f8-prizes.png' })
await page.keyboard.press('Escape')
await sleep(300)
await clickByText(page, 'BARRACKS')
await sleep(600)
await page.screenshot({ path: OUT + 'f9-barracks.png' })
await page.keyboard.press('Escape')
await sleep(300)

// back to a money machine: EASY must still vend fine
await clickByText(page, 'EASY')
await sleep(1000)
await page.screenshot({ path: OUT + 'f10-back-easy.png' })

console.log(
  JSON.stringify(
    { bal0, bal1, balAfterPreview, verifyLine, errors: errors.slice(0, 12), errorCount: errors.length },
    null,
    2,
  ),
)
await browser.close()
