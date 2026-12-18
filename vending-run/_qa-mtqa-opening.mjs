import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = '_qa-mtqa-shots'
const URL = 'http://localhost:5296/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({ executablePath: EXE, headless: false, protocolTimeout: 20000,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] })
try {
  // A: dense timeline capture, 412x915, no skip
  {
    const page = await browser.newPage()
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    const t0 = Date.now()
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 })
    console.log('domcontentloaded at', Date.now()-t0)
    for (let t = 0; t <= 3200; t += 200) {
      const target = t0 + t
      const now = Date.now()
      if (now < target) await sleep(target - now)
      await page.screenshot({ path: `${OUT}/timeline-412-${String(t).padStart(4,'0')}.png` })
    }
    await page.close()
  }
  // B: early-tap dead-zone test - tap at t~150ms (during scrim) and see if it registers as skip
  {
    const page = await browser.newPage()
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    const t0 = Date.now()
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 })
    const target = t0 + 150
    const now = Date.now()
    if (now < target) await sleep(target - now)
    console.log('tapping at', Date.now()-t0, 'ms')
    await page.touchscreen.tap(206, 457)
    await sleep(400)
    await page.screenshot({ path: `${OUT}/earlytap-01-immediate.png` })
    await sleep(1500)
    await page.screenshot({ path: `${OUT}/earlytap-02-settled.png` })
    await page.close()
  }
  // C: reduced-motion
  {
    const page = await browser.newPage()
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await sleep(300)
    await page.screenshot({ path: `${OUT}/reducedmotion-300ms.png` })
    await sleep(1000)
    await page.screenshot({ path: `${OUT}/reducedmotion-1300ms.png` })
    await page.close()
  }
  console.log('DONE-B')
} finally {
  await browser.close()
}
