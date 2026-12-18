import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: EXE, headless: false, protocolTimeout: 15000,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] })
try {
  const page = await browser.newPage()
  page.on('pageerror', e => console.log('pageerror', String(e)))
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto('http://localhost:5296/', { waitUntil: 'networkidle0', timeout: 30000 })
  console.log('loaded')
  await sleep(600)
  console.log('trying touch tap...')
  const t0 = Date.now()
  try {
    await page.touchscreen.tap(206, 457)
    console.log('tap ok in', Date.now()-t0)
  } catch (e) {
    console.log('tap FAILED', String(e), 'after', Date.now()-t0)
  }
  await sleep(2000)
  await page.screenshot({ path: '_qa-mtqa-shots/diag-after-tap.png' })
} finally {
  await browser.close()
}
