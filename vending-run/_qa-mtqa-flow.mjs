import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = '_qa-mtqa-shots'
const URL = 'http://localhost:5296/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({ executablePath: EXE, headless: false, protocolTimeout: 20000,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(500)
  await page.touchscreen.tap(206, 457) // skip opening
  await sleep(1600)
  await page.screenshot({ path: `${OUT}/flow-01-ready.png` })

  // find VEND button rect via DOM, then tap by touch at its center
  async function rectOfText(t) {
    return await page.evaluate((txt) => {
      const b = [...document.querySelectorAll('button')].find(x => x.textContent.replace(/\s+/g,' ').trim().toUpperCase().includes(txt.toUpperCase()))
      if (!b) return null
      const r = b.getBoundingClientRect()
      return { x: r.x + r.width/2, y: r.y + r.height/2, text: b.textContent.trim() }
    }, t)
  }

  // VEND 1: tap VEND button via touchscreen
  let vendRect = await rectOfText('VEND')
  console.log('vend1 rect', vendRect)
  await page.touchscreen.tap(Math.round(vendRect.x), Math.round(vendRect.y))
  await sleep(400)
  await page.screenshot({ path: `${OUT}/flow-02-vending.png` })
  await sleep(1400)
  await page.screenshot({ path: `${OUT}/flow-03-post-vend.png` })

  // check for skip/reveal control (cutscene)
  const revealSel = await page.evaluate(() => {
    const d = document.querySelector('div[aria-label="Reveal all cards"]')
    if (d) { const r = d.getBoundingClientRect(); return { x: r.x+r.width/2, y: r.y+r.height/2, found: true } }
    const btn = [...document.querySelectorAll('button')].find(b => /SKIP|REVEAL/i.test(b.textContent))
    if (btn) { const r = btn.getBoundingClientRect(); return { x: r.x+r.width/2, y: r.y+r.height/2, found: true, isButton: true } }
    return { found: false }
  })
  console.log('reveal control', revealSel)
  if (revealSel.found) {
    await page.touchscreen.tap(Math.round(revealSel.x), Math.round(revealSel.y))
    await sleep(600)
    await page.screenshot({ path: `${OUT}/flow-04-cutscene-tap1.png` })
    // tap again in case of second-stage reveal
    await page.touchscreen.tap(Math.round(revealSel.x), Math.round(revealSel.y))
    await sleep(600)
    await page.screenshot({ path: `${OUT}/flow-05-cutscene-tap2.png` })
  }
  await sleep(800)
  await page.screenshot({ path: `${OUT}/flow-06-settled.png` })
  await page.screenshot({ path: `${OUT}/flow-06b-settled-full.png`, fullPage: true })

  // find collect/take-packs control
  const collectRect = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('button, div[role="button"], [aria-label*="collect" i], [aria-label*="take" i]')]
    const b = cands.find(x => /COLLECT|TAKE YOUR PACKS|CONTINUE|NEW VEND/i.test(x.textContent||''))
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.x+r.width/2, y: r.y+r.height/2, text: b.textContent.trim().slice(0,40) }
  })
  console.log('collect control', collectRect)
  if (collectRect) {
    await page.touchscreen.tap(Math.round(collectRect.x), Math.round(collectRect.y))
    await sleep(800)
    await page.screenshot({ path: `${OUT}/flow-07-after-collect.png` })
  }

  // vend again
  vendRect = await rectOfText('VEND')
  console.log('vend2 rect', vendRect)
  if (vendRect) {
    await page.touchscreen.tap(Math.round(vendRect.x), Math.round(vendRect.y))
    await sleep(400)
    await page.screenshot({ path: `${OUT}/flow-08-vend2-vending.png` })
    await sleep(1500)
    await page.screenshot({ path: `${OUT}/flow-09-vend2-result.png` })
  }

  // pressed-state probe on a cream key (+ stepper)
  const stepperRect = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '+')
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.x+r.width/2, y: r.y+r.height/2 }
  })
  if (stepperRect) {
    await page.touchscreen.touchStart([{ x: Math.round(stepperRect.x), y: Math.round(stepperRect.y) }])
    await sleep(150)
    await page.screenshot({ path: `${OUT}/flow-10-pressed-key.png` })
    await page.touchscreen.touchEnd()
    await sleep(200)
    await page.screenshot({ path: `${OUT}/flow-11-released-key.png` })
  }

  fs.writeFileSync(`${OUT}/flow-errors.json`, JSON.stringify(errors, null, 2))
  console.log('FLOW-DONE errors:', errors.length)
} finally {
  await browser.close()
}
