// The opening at the three beats the brief names, plus the D1 proof: how many
// MACHINES are visible in the niche during the wide beat.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-inkhw'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  for (const v of [{ n: 'd1440x900', w: 1440, h: 900, m: false }, { n: 'p393x852', w: 393, h: 852, m: true }]) {
    const page = await browser.newPage()
    await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: 1, isMobile: v.m, hasTouch: v.m })
    const t0 = Date.now()
    await page.goto('http://localhost:5294/', { waitUntil: 'domcontentloaded', timeout: 30000 })
    for (const t of [700, 2300, 2900]) {
      const wait = t - (Date.now() - t0)
      if (wait > 0) await sleep(wait)
      await page.screenshot({ path: `${OUT}/opening-t${t}-${v.n}.png` })
      const s = await page.evaluate(() => {
        const ui = getComputedStyle(document.querySelector('.vend-root')).getPropertyValue('--vend-open-ui').trim()
        const backs = [...document.querySelectorAll('.vend-carousel-item.is-back')].map((e) => +getComputedStyle(e).opacity)
        return { openUi: ui, backOpacity: backs, opening: !!document.querySelector('.vend-opening') }
      })
      console.log(`${v.n} t=${t}ms  ${JSON.stringify(s)}`)
    }
    await page.close()
  }
} finally { await browser.close() }
