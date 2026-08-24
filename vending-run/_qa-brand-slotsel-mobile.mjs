// Brand-cohesion QA — slot-pick feature, mobile 412x915 (Pixel 7 portrait).
// Fresh probe, own port 5299.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const OUT = './shots-brand-slotsel-mobile'
fs.mkdirSync(OUT, { recursive: true })
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

function log(...a) { console.log(...a) }

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--window-size=412,915'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 412, height: 915, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  await page.goto('http://localhost:5299', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 1500))
  await page.screenshot({ path: `${OUT}/01-ready-noselect.png` })

  const cellCount = await page.evaluate(() => document.querySelectorAll('button[aria-label^="Select slot "]').length)
  log('slot cell count:', cellCount)

  // hit-target sizes for slot cells
  const rects = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button[aria-label^="Select slot "]')).map((b) => {
      const r = b.getBoundingClientRect()
      return { code: b.getAttribute('aria-label'), w: r.width, h: r.height, x: r.x, y: r.y }
    })
  })
  fs.writeFileSync(`${OUT}/cell-rects.json`, JSON.stringify(rects, null, 2))
  const minW = Math.min(...rects.map((r) => r.w))
  const minH = Math.min(...rects.map((r) => r.h))
  log('min cell size:', minW, minH)

  async function clickSlot(code) {
    return page.evaluate((code) => {
      const btn = Array.from(document.querySelectorAll('button[aria-label^="Select slot "]'))
        .find((b) => b.getAttribute('aria-label') === `Select slot ${code}`)
      if (btn) { btn.click(); return true }
      return false
    }, code)
  }
  log('click B2:', await clickSlot('B2'))
  await new Promise((r) => setTimeout(r, 900))
  await page.screenshot({ path: `${OUT}/02-ready-1selected.png` })

  // wordmark/RTP/play-safe visible check with hint present -> scroll doc height
  const docH = await page.evaluate(() => document.documentElement.scrollHeight)
  log('doc scroll height:', docH)

  const bodyText = await page.evaluate(() => document.body.innerText)
  fs.writeFileSync(`${OUT}/body-text-dump.txt`, bodyText)
  log('has RTP:', /96\.50|RTP/i.test(bodyText), 'has play-safe:', /play\s*safe|18\+|responsib/i.test(bodyText))

  // full page scroll capture
  await page.screenshot({ path: `${OUT}/03-fullpage.png`, fullPage: true })

  // typography on mobile
  const typo = await page.evaluate(() => {
    const hint = Array.from(document.querySelectorAll('span')).find((s) => s.textContent.includes('PICK YOUR SLOTS'))
    const tag = document.querySelector('.vend-slot-tag')
    return {
      hint: hint ? { fontSize: getComputedStyle(hint).fontSize, fontFamily: getComputedStyle(hint).fontFamily } : null,
      tag: tag ? { fontSize: getComputedStyle(tag).fontSize, fontFamily: getComputedStyle(tag).fontFamily } : null,
    }
  })
  fs.writeFileSync(`${OUT}/typography-mobile.json`, JSON.stringify(typo, null, 2))
  log('mobile typography:', JSON.stringify(typo))

  fs.writeFileSync(`${OUT}/console-errors.json`, JSON.stringify(errors, null, 2))
  log('console/page errors:', errors.length, JSON.stringify(errors))
} finally {
  await browser.close()
}
