// SPEC-INKHW C — the portrait band layout AFTER the tier row was removed.
// Measures RUNTIME rects (never source CSS), proves zero-scroll (100dvh) and
// that every portrait control still clears the 44px touch floor.
import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const VPS = [
  { n: '360x740', w: 360, h: 740 },
  { n: '393x852', w: 393, h: 852 },
  { n: '412x915', w: 412, h: 915 },
]
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
let fails = 0
try {
  for (const v of VPS) {
    const page = await browser.newPage()
    await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
    await new Promise((r) => setTimeout(r, 3600))
    const m = await page.evaluate(() => {
      const R = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1), bottom: +b.bottom.toFixed(1) } }
      const q = (s) => R(document.querySelector(s))
      const targets = [...document.querySelectorAll('.vend-controls-portrait button, .vend-controls-portrait select, .vend-topstrip button, .vend-arrow, .vend-codebar button')]
        .map((e) => ({ label: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 26), w: +e.getBoundingClientRect().width.toFixed(1), h: +e.getBoundingClientRect().height.toFixed(1) }))
      return {
        docH: document.documentElement.scrollHeight,
        winH: window.innerHeight,
        scrollable: document.documentElement.scrollHeight > window.innerHeight + 1,
        tierRowPresent: !!document.querySelector('.vend-controls-portrait [aria-pressed][aria-label], .vend-controls-portrait button[aria-pressed="true"]'),
        tierKeysInPortraitBand: [...document.querySelectorAll('.vend-controls-portrait button')].map((b) => (b.textContent || '').trim()).filter((t) => /^(EASY|MEDIUM|HARD)$/.test(t)),
        topstrip: q('.vend-topstrip'),
        stage: q('.vend-stage'),
        rail: q('.vend-rail'),
        controls: q('.vend-controls-portrait'),
        cta: q('.vend-cta'),
        rows: [...document.querySelectorAll('.vend-portrait-row')].map(R),
        strip: q('.vend-moneystrip'),
        stripVar: getComputedStyle(document.querySelector('.vend-root')).getPropertyValue('--vend-strip').trim(),
        targets,
      }
    })
    const small = m.targets.filter((t) => t.w < 44 || t.h < 44)
    const overlapStrip = m.controls && m.strip ? m.controls.bottom > m.strip.y + 0.5 : false
    console.log(`\n=== ${v.n} ===`)
    console.log(`  scroll      : docH=${m.docH} winH=${m.winH} -> ${m.scrollable ? 'SCROLLS (FAIL)' : 'ZERO-SCROLL ok'}`)
    console.log(`  EASY/MED/HARD keys in portrait band: ${JSON.stringify(m.tierKeysInPortraitBand)} -> ${m.tierKeysInPortraitBand.length === 0 ? 'REMOVED ok' : 'STILL PRESENT (FAIL)'}`)
    console.log(`  band 1 topstrip : ${JSON.stringify(m.topstrip)}`)
    console.log(`  band 2 stage    : ${JSON.stringify(m.stage)}`)
    console.log(`         rail     : ${JSON.stringify(m.rail)}`)
    console.log(`  band 3 controls : ${JSON.stringify(m.controls)}`)
    console.log(`           cta    : ${JSON.stringify(m.cta)}`)
    m.rows.forEach((r, i) => console.log(`           row${i + 1}  : ${JSON.stringify(r)}`))
    console.log(`  band 4 strip    : ${JSON.stringify(m.strip)}  (--vend-strip=${m.stripVar})`)
    console.log(`  controls vs strip overlap: ${overlapStrip ? 'OVERLAP (FAIL)' : 'clear ok'}`)
    console.log(`  touch targets   : ${m.targets.length} measured, under-44: ${small.length ? JSON.stringify(small) : 'none ok'}`)
    if (m.scrollable || m.tierKeysInPortraitBand.length || overlapStrip || small.length) fails++
    await page.close()
  }
} finally { await browser.close() }
console.log(`\n${fails === 0 ? 'ALL PORTRAIT GATES PASS' : `${fails} VIEWPORT(S) FAILED`}`)
