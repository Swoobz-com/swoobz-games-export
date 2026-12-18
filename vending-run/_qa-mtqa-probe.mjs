import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = '_qa-mtqa-shots'
const URL = 'http://localhost:5296/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const viewports = [
  { name: '360x740', width: 360, height: 740, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: '393x852', width: 393, height: 852, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: '412x915', width: 412, height: 915, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: '852x393-landscape', width: 852, height: 393, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
]

const results = {}

async function measureAll(page) {
  return await page.evaluate(() => {
    function rectOf(el) {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width/2, cy: r.y + r.height/2 }
    }
    const doc = document.documentElement
    const body = document.body
    const scrollInfo = {
      docScrollH: doc.scrollHeight, docClientH: doc.clientHeight,
      bodyScrollH: body.scrollHeight, bodyClientH: body.clientHeight,
      innerH: window.innerHeight, innerW: window.innerWidth,
      hasVScroll: doc.scrollHeight > doc.clientHeight + 1,
    }
    const out = { scrollInfo, elements: {} }
    // find candidate targets
    const btns = [...document.querySelectorAll('button')]
    function findByText(t) {
      return btns.find(b => b.textContent.replace(/\s+/g,' ').trim().toUpperCase().includes(t.toUpperCase()))
    }
    const vend = findByText('VEND')
    const clear = findByText('CLEAR')
    const help = findByText('HELP') || findByText('?') || document.querySelector('[aria-label*="help" i]')
    const leftArrow = document.querySelector('[aria-label*="previous" i], [aria-label*="left" i], [aria-label*="prev" i]') || btns.find(b=>/[◀‹<]/.test(b.textContent))
    const rightArrow = document.querySelector('[aria-label*="next" i], [aria-label*="right" i]') || btns.find(b=>/[▶›>]/.test(b.textContent))
    const select = document.querySelector('select')
    const codePanel = document.querySelector('[aria-label*="code" i], [class*="code" i], [class*="slot" i]')
    const steppers = [...document.querySelectorAll('button')].filter(b => /^[+\-−–]$/.test(b.textContent.trim()))
    const moneyStrip = document.querySelector('[class*="money" i], [class*="balance" i], [aria-label*="balance" i]')

    function pack(el, label) {
      if (!el) { out.elements[label] = null; return }
      const r = rectOf(el)
      const cs = getComputedStyle(el)
      out.elements[label] = { rect: r, touchAction: cs.touchAction, visible: cs.display !== 'none' && cs.visibility !== 'hidden' && r.w > 0 && r.h > 0 }
    }
    pack(vend, 'VEND')
    pack(clear, 'CLEAR')
    pack(help, 'HELP')
    pack(leftArrow, 'ARROW_LEFT')
    pack(rightArrow, 'ARROW_RIGHT')
    pack(select, 'SELECT')
    pack(codePanel, 'CODE_PANEL')
    pack(moneyStrip, 'MONEY_STRIP')
    out.elements.STEPPERS = steppers.map(s => { const r = rectOf(s); const cs = getComputedStyle(s); return { text: s.textContent.trim(), rect: r, touchAction: cs.touchAction } })
    // difficulty/tier row check
    const tierButtons = [...document.querySelectorAll('button, [role="tab"], [class*="tier" i]')].filter(b => /EASY|MEDIUM|HARD|TIDE|STORM|OBSIDIAN/i.test(b.textContent))
    out.tierRow = tierButtons.map(b => { const r = rectOf(b); return { text: b.textContent.trim(), rect: r, visible: getComputedStyle(b).display !== 'none' } })
    // all buttons/selects for global hit-target sweep
    out.allInteractive = [...document.querySelectorAll('button, select, a, [role="button"]')].map(el => {
      const r = rectOf(el)
      const cs = getComputedStyle(el)
      return { tag: el.tagName, text: el.textContent.trim().slice(0,30), rect: r, touchAction: cs.touchAction, visible: cs.display!=='none' && r.w>0 && r.h>0 }
    })
    return out
  })
}

const browser = await puppeteer.launch({ executablePath: EXE, headless: false, protocolTimeout: 20000,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] })
try {
  for (const vp of viewports) {
    console.log('--- viewport', vp.name)
    const page = await browser.newPage()
    const consoleErrors = []
    page.on('pageerror', e => consoleErrors.push('pageerror: ' + String(e)))
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push('console.error: ' + msg.text()) })
    await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: vp.deviceScaleFactor, isMobile: vp.isMobile, hasTouch: vp.hasTouch })
    const t0 = Date.now()
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
    // skip opening via tap (per SPEC-OPENING-0901: pointerdown/keydown skips)
    await sleep(600)
    await page.screenshot({ path: `${OUT}/${vp.name}-00-opening.png` })
    // real CDP touch tap to skip opening
    const cx = Math.floor(vp.width/2), cy = Math.floor(vp.height/2)
    try {
      await page.touchscreen.tap(cx, cy)
      console.log('  skip tap ok')
    } catch (e) {
      console.log('  skip tap FAILED', String(e))
    }
    await sleep(1500)
    await page.screenshot({ path: `${OUT}/${vp.name}-01-ready.png` })
    await page.screenshot({ path: `${OUT}/${vp.name}-01-ready-full.png`, fullPage: true })
    const m = await measureAll(page)
    results[vp.name] = { measure: m, consoleErrorsAtLoad: [...consoleErrors], loadMs: Date.now()-t0 }
    await page.close()
  }
  fs.writeFileSync(`${OUT}/_measurements.json`, JSON.stringify(results, null, 2))
  console.log('DONE')
} finally {
  await browser.close()
}
