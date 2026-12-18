// _qa-bv5-widest.mjs — 360x740: set price 10.00 + packs 20 via the REAL selects,
// then screenshot the portrait row (steppers) for VISUAL clip inspection.
// measureText lies for native selects; only the screenshot counts.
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

  // enumerate options so we pick the true widest values
  const opts = await page.evaluate(() => {
    const p = document.querySelector('select[aria-label="Pack price"]')
    const k = document.querySelector('select[aria-label="Packs this vend"]')
    return {
      price: [...p.options].map((o) => ({ value: o.value, label: (o.textContent || '').trim() })),
      packs: [...k.options].map((o) => o.value),
    }
  })
  console.log('price options:', opts.price.map((o) => o.value + '=' + o.label).join(','))
  console.log('packs options:', opts.packs.join(','))
  const ten = opts.price.find((o) => o.label === '10.00')
  if (!ten) fail('price option labelled 10.00 missing: ' + opts.price.map((o) => o.label).join(','))
  if (!opts.packs.includes('20')) fail('packs option 20 missing')

  await page.select('select[aria-label="Pack price"]', ten ? ten.value : opts.price[opts.price.length - 1].value)
  await page.select('select[aria-label="Packs this vend"]', '20')
  await new Promise((r) => setTimeout(r, 400))

  const st = await page.evaluate(() => {
    const p = document.querySelector('select[aria-label="Pack price"]')
    const k = document.querySelector('select[aria-label="Packs this vend"]')
    const cs = getComputedStyle(p)
    const row = document.querySelectorAll('.vend-stepper-row')
    const rects = [...row].map((r) => r.getBoundingClientRect())
    const top = Math.min(...rects.map((r) => r.top))
    const bottom = Math.max(...rects.map((r) => r.bottom))
    return {
      price: (p.selectedOptions[0] && p.selectedOptions[0].textContent || '').trim(), packs: k.value,
      selPad: cs.padding, selFont: cs.fontSize,
      pRect: p.getBoundingClientRect().toJSON(),
      kRect: k.getBoundingClientRect().toJSON(),
      clipTop: top, clipBottom: bottom, iw: innerWidth, ih: innerHeight,
      docH: document.documentElement.scrollHeight,
    }
  })
  if (st.price.includes('10.00') && st.packs === '20') pass(`selects hold widest values (${st.price}, ${st.packs})`)
  else fail(`select values ${st.price} / ${st.packs}`)
  console.log(`select computed padding=${st.selPad} font=${st.selFont}`)
  if (st.docH === st.ih) pass('still no scroll with widest values')
  else fail(`scroll appeared: docH ${st.docH} vs ih ${st.ih}`)

  const clip = { x: 0, y: Math.max(0, st.clipTop - 24), width: st.iw, height: Math.min(st.ih, st.clipBottom + 12) - Math.max(0, st.clipTop - 24) }
  const shot = path.join(SHOTS, 'widest-360x740-stepperrow.png')
  await page.screenshot({ path: shot, clip })
  console.log('clip shot: ' + shot)
  const full = path.join(SHOTS, 'widest-360x740-full.png')
  await page.screenshot({ path: full })
  console.log('full shot: ' + full)

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
  if (failed.length) fail('failed requests: ' + failed.join(' || '))
} catch (e) {
  fail('EXCEPTION: ' + e.message)
} finally {
  await browser.close()
  console.log(fails === 0 ? 'VERDICT widest: PASS (pending visual)' : `VERDICT widest: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
