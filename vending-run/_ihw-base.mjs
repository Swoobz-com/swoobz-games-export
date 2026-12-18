// Baseline: current look before the INK HARDWARE tokens land.
import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-inkhw'
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  for (const v of [{ n: 'base-desktop-1440x900', w: 1440, h: 900 }, { n: 'base-portrait-393x852', w: 393, h: 852 }]) {
    const page = await browser.newPage()
    await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: 1 })
    await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
    await new Promise((r) => setTimeout(r, 3600))
    await page.screenshot({ path: `${OUT}/${v.n}.png` })
    // What sits behind the control column? sample the plate under the cards.
    const info = await page.evaluate(() => {
      const q = (s) => document.querySelector(s)
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.w?.toFixed?.(1) ?? +b.width.toFixed(1), h: +b.height.toFixed(1) } }
      const cards = [...document.querySelectorAll('.vend-card')].map((c) => r(c))
      const cam = q('.vend-roomcam')
      const plate = cam?.firstElementChild
      return { controls: r(q('.vend-controls')), cards, plate: plate ? r(plate) : null, root: r(q('.vend-root')) }
    })
    console.log(v.n, JSON.stringify(info, null, 1))
    await page.close()
  }
} finally { await browser.close() }
