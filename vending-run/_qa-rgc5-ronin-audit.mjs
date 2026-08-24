/* RG-C5 structural audit probe for RONIN ZERO (machine #4). Port 5294 only.
 * Round 1: $5 x2 packs. Round 2: $25 x2 packs. Round 3: MYTHICAL preview.
 * Captures disclosure/PLAY SAFE persistence, balance debit exactness,
 * fanfare presentation, console errors. Written FRESH (no PowerShell -replace). */
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core')
import fs from 'fs'

const OUT = new URL('./shots-rgc5-ronin/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const clickByText = async (page, txt) =>
  page.evaluate((t) => {
    const btns = [...document.querySelectorAll('button')]
    const b =
      btns.find((x) => (x.textContent || '').trim() === t) ||
      btns.find((x) => (x.textContent || '').includes(t))
    if (b) {
      b.click()
      return true
    }
    return false
  }, txt)

const readBalance = (page) =>
  page.evaluate(() => {
    const spans = [...document.querySelectorAll('span')]
    const i = spans.findIndex((s) => s.textContent === 'BALANCE')
    return i >= 0 ? spans[i + 1]?.textContent : null
  })

const readDisclosure = (page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll('div')].map((d) => d.textContent || '')
    const line = all.find((t) => t.includes('COSMETIC PACKS') || t.includes('PLAY SAFE'))
    return line || null
  })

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

await page.goto('http://localhost:5294/', { waitUntil: 'networkidle0' })
await sleep(800)
await page.screenshot({ path: OUT + 'f0-idle.png' })

await clickByText(page, 'RONIN')
await sleep(1100)
const disclosureAtArm = await readDisclosure(page)
await page.screenshot({ path: OUT + 'f1-ronin-armed.png' })

// ── ROUND 1: $5, 2 packs ──────────────────────────────────────────────────
const bal0 = await readBalance(page)
await clickByText(page, '5.00')
await sleep(200)
await clickByText(page, 'VEND 2 PACK') // packCount defaults 3; set to 2 if control exists
await sleep(200)
await page.screenshot({ path: OUT + 'f2-round1-armed.png' })
// fallback: press whatever VEND button exists
await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button')]
  const b = btns.find((x) => (x.textContent || '').trim().startsWith('VEND'))
  if (b) b.click()
})
await sleep(1500)
await page.screenshot({ path: OUT + 'f3-round1-vending.png' })
await sleep(820 * 3 + 1400)
await sleep(2600)
await page.screenshot({ path: OUT + 'f4-round1-rip.png' })
const disclosureDuringVend = await readDisclosure(page)
await clickByText(page, 'SKIP · SHOW RESULT')
await sleep(600)
await page.screenshot({ path: OUT + 'f5-round1-receipt.png' })
const verifyLine1 = await page.evaluate(() => {
  const s = [...document.querySelectorAll('summary')].map((x) => x.textContent)
  return s.join(' | ')
})
const bal1 = await readBalance(page)
await clickByText(page, 'ENLIST ALL')
await sleep(600)

// ── ROUND 2: $25 ──────────────────────────────────────────────────────────
await clickByText(page, '25.00')
await sleep(200)
await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button')]
  const b = btns.find((x) => (x.textContent || '').trim().startsWith('VEND'))
  if (b) b.click()
})
await sleep(1500)
await page.screenshot({ path: OUT + 'f6-round2-vending.png' })
await sleep(820 * 3 + 1400)
await sleep(2600)
await page.screenshot({ path: OUT + 'f7-round2-rip.png' })
await clickByText(page, 'SKIP · SHOW RESULT')
await sleep(600)
await page.screenshot({ path: OUT + 'f8-round2-receipt.png' })
const verifyLine2 = await page.evaluate(() => {
  const s = [...document.querySelectorAll('summary')].map((x) => x.textContent)
  return s.join(' | ')
})
const bal2 = await readBalance(page)
await clickByText(page, 'ENLIST ALL')
await sleep(600)

// ── ROUND 3: MYTHICAL preview — structural identity check vs real rip ─────
const balBeforePreview = await readBalance(page)
await clickByText(page, 'MYTHICAL')
await sleep(2600)
await page.screenshot({ path: OUT + 'f9-preview-rip.png' })
await sleep(2600)
await page.screenshot({ path: OUT + 'f10-preview-cards.png' })
const previewLabel = await page.evaluate(() => {
  const all = [...document.querySelectorAll('div')].map((d) => d.textContent || '')
  return all.find((t) => t.includes('PREVIEW') && t.includes('OPENING')) || null
})
await clickByText(page, 'SKIP · SHOW RESULT')
await sleep(500)
await page.screenshot({ path: OUT + 'f11-preview-receipt.png' })
await clickByText(page, 'CLOSE PREVIEW')
await sleep(400)
const balAfterPreview = await readBalance(page)

const disclosureAfterAll = await readDisclosure(page)

// back to a money machine sanity check
await clickByText(page, 'EASY')
await sleep(1000)
await page.screenshot({ path: OUT + 'f12-back-easy.png' })

console.log(
  JSON.stringify(
    {
      bal0,
      bal1,
      bal2,
      balBeforePreview,
      balAfterPreview,
      previewSpentNothing: balBeforePreview === balAfterPreview,
      disclosureAtArm,
      disclosureDuringVend,
      disclosureAfterAll,
      disclosureAlwaysPresent:
        !!disclosureAtArm && !!disclosureDuringVend && !!disclosureAfterAll,
      previewLabel,
      verifyLine1,
      verifyLine2,
      errors: errors.slice(0, 20),
      errorCount: errors.length,
    },
    null,
    2,
  ),
)
await browser.close()
