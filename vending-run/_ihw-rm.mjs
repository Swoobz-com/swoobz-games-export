// Reduced motion + skip paths still hold after the round-2 tokens.
import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  {
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.goto('http://localhost:5294/', { waitUntil: 'domcontentloaded', timeout: 30000 })
    await sleep(90)
    const s = await page.evaluate(() => ({
      opening: !!document.querySelector('.vend-opening'),
      fade: !!document.querySelector('.vend-openfade'),
      stageTf: getComputedStyle(document.querySelector('.vend-stage')).transform,
      backOpacity: [...document.querySelectorAll('.vend-carousel-item.is-back')].map((e) => +getComputedStyle(e).opacity),
    }))
    console.log('REDUCED @90ms:', JSON.stringify(s))
    await page.screenshot({ path: 'shots-inkhw/reduced-motion-90ms.png' })
    await page.close()
  }
  {
    const page = await browser.newPage()
    await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    await page.goto('http://localhost:5294/', { waitUntil: 'domcontentloaded', timeout: 30000 })
    await sleep(900)
    await page.mouse.click(200, 400)
    await sleep(160)
    const s = await page.evaluate(() => ({
      opening: !!document.querySelector('.vend-opening'),
      stageTf: getComputedStyle(document.querySelector('.vend-stage')).transform,
      openUi: getComputedStyle(document.querySelector('.vend-root')).getPropertyValue('--vend-open-ui').trim(),
      backOpacity: [...document.querySelectorAll('.vend-carousel-item.is-back')].map((e) => +getComputedStyle(e).opacity),
    }))
    console.log('SKIP  @1060ms:', JSON.stringify(s))
    await page.screenshot({ path: 'shots-inkhw/skip-after-press.png' })
    await page.close()
  }
} finally { await browser.close() }
