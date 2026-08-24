// AUTOMAT: one full vend on the HARD machine — settle + receipt must carry the tier.
import puppeteer from 'puppeteer-core'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1440,1100'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('http://localhost:5283/', { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(900)
  const click = async (t, prefix = false) =>
    page.evaluate(
      ({ needle, pfx }) => {
        const el = [...document.querySelectorAll('button')].find((b) => {
          const txt = b.textContent.replace(/\s+/g, ' ').trim()
          return pfx ? txt.startsWith(needle) : txt === needle
        })
        if (el) el.click()
        return !!el
      },
      { needle: t, pfx: prefix },
    )
  await click('HARD')
  await sleep(800)
  await click('VEND 3 PACK', true)
  await sleep(5600)
  await page.evaluate(() => {
    const d = document.querySelector('details')
    if (d) d.open = true
  })
  await sleep(200)
  const txt = await page.evaluate(() => document.body.innerText)
  const settled = txt.includes('TRAY SERVED')
  const tierOnReceipt = txt.includes('HARD · OBSIDIAN')
  const tagOnReceipt = txt.includes('VENDPACK:hard')
  await page.screenshot({ path: 'shots-tiers/7-hard-settled.png' })
  console.log(JSON.stringify({ settled, tierOnReceipt, tagOnReceipt, errors: errors.length }))
} finally {
  await browser.close()
}
