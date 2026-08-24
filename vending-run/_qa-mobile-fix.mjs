// AUTOMAT: mobile blocker re-verify — auto-scroll on vend/settle + responsive
// cutscene grid at 20 packs (Pixel 7).
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-mobile-fix'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--window-size=500,1000'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('http://localhost:5283/', { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(1200)
  // Scroll DOWN to the controls (a real player's position), set 20 packs, VEND.
  await page.evaluate(() => {
    const sel = [...document.querySelectorAll('select')].find(
      (s) => s.getAttribute('aria-label') === 'Packs this vend',
    )
    sel?.scrollIntoView({ block: 'center' })
    if (sel) {
      sel.value = '20'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await sleep(300)
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND 20 PACK'),
    )
    el?.click()
  })
  // NO manual scroll — auto-scroll must bring the stage into view.
  await sleep(1400)
  const scrollAfterVend = await page.evaluate(() => window.scrollY)
  await page.screenshot({ path: `${OUT}/1-after-vend-noscroll.png` })
  // Skip the vend → settle → cutscene.
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.replace(/\s+/g, ' ').trim().startsWith('SKIP · SHOW ALL PACKS'),
    )
    el?.click()
  })
  await sleep(1100)
  // Cutscene running; wait until spread+flips done (20 packs ≈ 700+1050+620+900+1700+460 ≈ 5.4s)
  await sleep(5600)
  await page.screenshot({ path: `${OUT}/2-cutscene-grid20.png` })
  const grid = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].filter((i) =>
      (i.getAttribute('src') || '').includes('/skin/cards/'),
    )
    const rects = imgs.map((i) => i.getBoundingClientRect())
    const minX = Math.min(...rects.map((r) => r.left))
    const maxX = Math.max(...rects.map((r) => r.right))
    return { cards: imgs.length, minX, maxX, vw: window.innerWidth }
  })
  // Tap to continue → receipt visible without scrolling.
  await page.touchscreen.tap(206, 400)
  await sleep(700)
  const collect = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.replace(/\s+/g, ' ').trim() === 'COLLECT',
    )
    if (!el) return { found: false }
    const r = el.getBoundingClientRect()
    return { found: true, top: r.top, bottom: r.bottom, vh: window.innerHeight }
  })
  await page.screenshot({ path: `${OUT}/3-receipt-noscroll.png` })
  console.log(JSON.stringify({ scrollAfterVend, grid, collect, errors: errors.length }))
} finally {
  await browser.close()
}
