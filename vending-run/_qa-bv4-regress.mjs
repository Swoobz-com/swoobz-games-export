// _qa-bv4-regress.mjs — regression: desktop 1280x800 + compact landscape 852x393.
import path from 'node:path'
import { launch, wirePage, measureControls, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

ensureShots()
const browser = await launch()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL · ' + s) }
const pass = (s) => console.log('PASS · ' + s)
try {
  // desktop
  {
    const page = await browser.newPage()
    const { errors } = wirePage(page)
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 1200))
    const d = await page.evaluate(() => {
      const v = document.querySelector('.vend-cta')
      const r = v.getBoundingClientRect()
      const grid = getComputedStyle(document.querySelector('.vend-shell'))
      return {
        cta: { w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
        display: grid.display, cols: grid.gridTemplateColumns,
        topstrip: !!document.querySelector('.vend-topstrip'),
        moneystrip: !!document.querySelector('.vend-moneystrip'),
        slots: document.querySelectorAll('.vend-slot-cell').length,
        idCard: !!document.querySelector('.vend-card-id'),
        lastVends: [...document.querySelectorAll('div,section')].some((el) => (el.textContent || '').trim().startsWith('LAST VENDS')),
      }
    })
    console.log('desktop:', JSON.stringify(d))
    if (d.display === 'grid' && d.cols.split(' ').length === 2) pass('desktop: two-column grid intact')
    else fail('desktop shell layout: ' + d.display + ' / ' + d.cols)
    if (Math.abs(d.cta.w - 320) <= 12 && Math.abs(d.cta.h - 55) <= 4) pass(`desktop VEND ${d.cta.w}x${d.cta.h} (~320x55)`)
    else fail(`desktop VEND ${d.cta.w}x${d.cta.h}, expected ~320x55`)
    if (!d.topstrip && d.idCard) pass('desktop: identity card present, no portrait topstrip')
    else fail(`desktop bands wrong: topstrip=${d.topstrip} idCard=${d.idCard}`)
    if (d.slots === 20) pass('desktop: slot-pick offered (20 cells)')
    else fail('desktop slots: ' + d.slots)
    await page.screenshot({ path: path.join(SHOTS, 'regress-desktop-1280x800.png') })
    if (errors.length) fail('desktop console errors: ' + errors.join(' || '))
    await page.close()
  }
  // compact landscape
  {
    const page = await browser.newPage()
    const { errors } = wirePage(page)
    await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 1200))
    const l = await page.evaluate(() => {
      const v = document.querySelector('.vend-cta')
      const r = v.getBoundingClientRect()
      const grid = getComputedStyle(document.querySelector('.vend-shell'))
      return {
        cta: { w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
        display: grid.display, cols: grid.gridTemplateColumns,
        topstrip: !!document.querySelector('.vend-topstrip'),
        slots: document.querySelectorAll('.vend-slot-cell').length,
        docH: document.documentElement.scrollHeight, ih: innerHeight,
      }
    })
    console.log('landscape:', JSON.stringify(l))
    if (l.display === 'grid' && l.cols.split(' ').length === 2) pass('landscape: two-column grid intact')
    else fail('landscape shell layout: ' + l.display + ' / ' + l.cols)
    if (Math.abs(l.cta.w - 300) <= 12 && Math.abs(l.cta.h - 47) <= 4) pass(`landscape VEND ${l.cta.w}x${l.cta.h} (~300x47)`)
    else fail(`landscape VEND ${l.cta.w}x${l.cta.h}, expected ~300x47`)
    if (l.slots === 0) pass('landscape: slot-pick NOT offered')
    else fail('landscape slots offered: ' + l.slots)
    if (!l.topstrip) pass('landscape: no portrait topstrip')
    else fail('landscape has portrait topstrip')
    await page.screenshot({ path: path.join(SHOTS, 'regress-landscape-852x393.png') })
    if (errors.length) fail('landscape console errors: ' + errors.join(' || '))
    await page.close()
  }
} catch (e) {
  fail('EXCEPTION: ' + e.message)
} finally {
  await browser.close()
  console.log(fails === 0 ? 'VERDICT regress: PASS' : `VERDICT regress: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
