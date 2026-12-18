import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = '_qa-mtqa-shots'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: EXE, headless: false, protocolTimeout: 20000,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto('http://localhost:5296/', { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(500)
  await page.touchscreen.tap(206, 457)
  await sleep(1600)
  const stepperRect = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '+')
    const r = b.getBoundingClientRect()
    return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) }
  })
  console.log('stepper', stepperRect)
  await page.touchscreen.touchStart({ x: stepperRect.x, y: stepperRect.y })
  await sleep(150)
  await page.screenshot({ path: `${OUT}/press-01-pressed.png`, clip: { x: stepperRect.x-80, y: stepperRect.y-80, width: 160, height: 160 } })
  await page.touchscreen.touchEnd()
  await sleep(200)
  await page.screenshot({ path: `${OUT}/press-02-released.png`, clip: { x: stepperRect.x-80, y: stepperRect.y-80, width: 160, height: 160 } })
  console.log('PRESS-DONE')
} finally {
  await browser.close()
}
