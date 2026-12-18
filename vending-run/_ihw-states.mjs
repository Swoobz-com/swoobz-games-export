// SPEC-INKHW verify shots: ready / vending / settled / cutscene on the six
// viewports the spec names. Real drive, real renders (qa-real-render).
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-inkhw'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const VPS = [
  { n: 'd1440x900', w: 1440, h: 900, m: false },
  { n: 'd1280x800', w: 1280, h: 800, m: false },
  { n: 'p393x852', w: 393, h: 852, m: true },
  { n: 'p360x740', w: 360, h: 740, m: true },
  { n: 'p412x915', w: 412, h: 915, m: true },
  { n: 'l852x393', w: 852, h: 393, m: true },
]
const clickStart = (page, needle) =>
  page.evaluate((n) => {
    const el = [...document.querySelectorAll('button')].find((b) => b.textContent.replace(/\s+/g, ' ').trim().startsWith(n))
    if (!el || el.disabled) return false
    el.click(); return true
  }, needle)
const phase = (page) => page.evaluate(() => ({
  vending: !!document.querySelector('.vend-cta') && /SKIP/.test(document.querySelector('.vend-cta').textContent),
  settled: !!document.querySelector('[data-settled], .vend-settled') || /COLLECT/.test(document.body.innerText),
  rip: !!document.querySelector('.rip-pack-in, .rip-seam, [class*="rip-"]'),
}))
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  for (const v of VPS) {
    for (const mode of ['cutsceneOff', 'cutsceneOn']) {
      const page = await browser.newPage()
      await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: 1, isMobile: v.m, hasTouch: v.m })
      await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
      await sleep(3400)
      if (mode === 'cutsceneOff') {
        await clickStart(page, 'CUTSCENE')
        await sleep(300)
        await page.screenshot({ path: `${OUT}/state-ready-${v.n}.png` })
        const ok = await clickStart(page, 'VEND')
        await sleep(900)
        await page.screenshot({ path: `${OUT}/state-vending-${v.n}.png` })
        await sleep(5200)
        await page.screenshot({ path: `${OUT}/state-settled-${v.n}.png` })
        console.log(`${v.n} ready/vending/settled  vend-clicked=${ok}  ${JSON.stringify(await phase(page))}`)
      } else {
        const ok = await clickStart(page, 'VEND')
        await sleep(5200)
        await page.screenshot({ path: `${OUT}/state-cutscene-${v.n}.png` })
        console.log(`${v.n} cutscene              vend-clicked=${ok}  ${JSON.stringify(await phase(page))}`)
      }
      await page.close()
    }
  }
} finally { await browser.close() }
