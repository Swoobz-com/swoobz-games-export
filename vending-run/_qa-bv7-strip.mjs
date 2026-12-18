// _qa-bv7-strip.mjs — 360x740: money strip vs stepper row rects (no overlap),
// legal line renders on ONE line, --vend-strip is measured, letterbox not black.
import path from 'node:path'
import { launch, wirePage, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

ensureShots()
const browser = await launch()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL - ' + s) }
const pass = (s) => console.log('PASS - ' + s)
try {
  const page = await browser.newPage()
  const { errors, failed } = wirePage(page)
  await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))

  const m = await page.evaluate(() => {
    const strip = document.querySelector('.vend-moneystrip')
    const rows = [...document.querySelectorAll('.vend-stepper-row')]
    const legal = document.querySelector('.vend-money-legal')
    const sr = strip ? strip.getBoundingClientRect() : null
    const rowTop = rows.length ? Math.min(...rows.map((r) => r.getBoundingClientRect().top)) : null
    const rowBottom = rows.length ? Math.max(...rows.map((r) => r.getBoundingClientRect().bottom)) : null
    const rowRects = rows.map((r) => r.getBoundingClientRect().toJSON())
    let legalInfo = null
    if (legal) {
      const lr = legal.getBoundingClientRect()
      const cs = getComputedStyle(legal)
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4
      legalInfo = {
        rect: lr.toJSON(), lineHeight: lh, whiteSpace: cs.whiteSpace,
        overflow: cs.overflow, textOverflow: cs.textOverflow,
        scrollW: legal.scrollWidth, clientW: legal.clientWidth,
        lines: Math.round(lr.height / lh),
        text: (legal.textContent || '').trim(),
      }
    }
    const rootVar = getComputedStyle(document.querySelector('.vend-root') || document.body).getPropertyValue('--vend-strip').trim()
    // any element carrying --vend-strip inline
    const carrier = [...document.querySelectorAll('[style]')].find((el) => (el.getAttribute('style') || '').includes('--vend-strip'))
    return {
      strip: sr ? sr.toJSON() : null,
      stripVar: rootVar || (carrier ? getComputedStyle(carrier).getPropertyValue('--vend-strip').trim() : null),
      rowTop, rowBottom, rowRects,
      legal: legalInfo,
      docH: document.documentElement.scrollHeight, ih: innerHeight, iw: innerWidth,
    }
  })
  if (!m.strip) fail('money strip missing')
  else {
    console.log(`strip rect y ${m.strip.y.toFixed(1)} h ${m.strip.height.toFixed(1)} bottom ${(m.strip.y + m.strip.height).toFixed(1)} · stepper rows top ${m.rowTop.toFixed(1)} bottom ${m.rowBottom.toFixed(1)} · --vend-strip=${m.stripVar}`)
    if (m.strip.top >= m.rowBottom - 0.5) pass(`no overlap: stepper bottom ${m.rowBottom.toFixed(1)} <= strip top ${m.strip.top.toFixed(1)}`)
    else fail(`OVERLAP: strip top ${m.strip.top.toFixed(1)} < stepper bottom ${m.rowBottom.toFixed(1)}`)
    if (m.strip.top + m.strip.height <= m.ih + 0.5) pass('strip fully in viewport')
    else fail(`strip bottom ${(m.strip.top + m.strip.height).toFixed(1)} > ih ${m.ih}`)
    const varPx = parseFloat(m.stripVar)
    if (varPx && Math.abs(varPx - m.strip.height) <= 2) pass(`--vend-strip ${m.stripVar} matches measured strip height ${m.strip.height.toFixed(1)}`)
    else fail(`--vend-strip ${m.stripVar} vs measured ${m.strip.height.toFixed(1)}`)
  }
  if (!m.legal) fail('legal line missing')
  else {
    console.log(`legal: lines ${m.legal.lines} h ${m.legal.rect.height.toFixed(1)} lh ${m.legal.lineHeight} whiteSpace ${m.legal.whiteSpace} scrollW ${m.legal.scrollW} clientW ${m.legal.clientW}`)
    console.log('legal text: ' + m.legal.text)
    if (m.legal.lines === 1) pass('legal renders one line')
    else fail(`legal wraps to ${m.legal.lines} lines`)
  }
  if (m.docH === m.ih) pass('no scroll')
  else fail(`scroll: docH ${m.docH} vs ih ${m.ih}`)

  const shot = path.join(SHOTS, 'strip-360x740-bottom.png')
  await page.screenshot({ path: shot, clip: { x: 0, y: Math.max(0, m.rowTop - 20), width: m.iw, height: m.ih - Math.max(0, m.rowTop - 20) } })
  console.log('clip shot: ' + shot)

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
  if (failed.length) fail('failed requests: ' + failed.join(' || '))
} catch (e) {
  fail('EXCEPTION: ' + e.message)
} finally {
  await browser.close()
  console.log(fails === 0 ? 'VERDICT strip: PASS (pending visual)' : `VERDICT strip: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
