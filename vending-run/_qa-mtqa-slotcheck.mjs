import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: EXE, headless: false,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto('http://localhost:5296/', { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(500)
  await page.touchscreen.tap(206, 457)
  await sleep(1600)
  const r = await page.evaluate(() => {
    const a1 = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'A1')
    if (!a1) return null
    const rect = a1.getBoundingClientRect()
    const cs = getComputedStyle(a1)
    return { w: rect.width, h: rect.height, touchAction: cs.touchAction }
  })
  console.log('A1', r)
  console.log('SLOTCHECK-DONE')
} finally { await browser.close() }
