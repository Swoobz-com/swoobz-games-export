// _qa-bv8-journey-noslots.mjs <w> <h> — full REAL-TOUCH journey at a viewport
// where slot-pick is NOT offered (canvas < 337px). Verifies 0 cells, then:
// HARD rotate -> steppers -> cutscene ON -> VEND -> rip in viewport -> continue
// -> verified receipt -> COLLECT -> ready. 0 errors, 0 failed requests.
import path from 'node:path'
import { launch, wirePage, tapControl, waitFor, URL, ensureShots, SHOTS, FIND_CONTROLS } from './_qa-bv-lib.mjs'

const W = Number(process.argv[2] ?? 360)
const H = Number(process.argv[3] ?? 740)
ensureShots()

const browser = await launch()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL - ' + s) }
const pass = (s) => console.log('PASS - ' + s)
try {
  const page = await browser.newPage()
  const { errors, failed } = wirePage(page)
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))

  const state = () => page.evaluate(`(() => {
    const f = ${FIND_CONTROLS}
    const active = [...document.querySelectorAll('.vend-carousel-item')].map((el) => !el.className.includes('is-back'))
    return {
      hardPressed: f.hard ? f.hard.getAttribute('aria-pressed') : null,
      price: f.priceSelect ? f.priceSelect.value : null,
      packs: f.packsSelect ? f.packsSelect.value : null,
      cutsceneText: f.cutscene ? (f.cutscene.textContent || '').trim() : null,
      activeFlags: active,
      cells: document.querySelectorAll('.vend-slot-cell').length,
    }
  })()`)

  const s0 = await state()
  if (s0.cells === 0) pass('slot-pick correctly NOT offered at ' + W + 'x' + H)
  else fail('slot cells present: ' + s0.cells)

  // 1. HARD rotates
  await tapControl(page, 'hard')
  await new Promise((r) => setTimeout(r, 1000))
  const s1 = await state()
  if (s1.hardPressed === 'true' && s0.hardPressed !== 'true') pass('HARD chip: aria-pressed true after tap')
  else fail(`HARD chip: pressed ${s0.hardPressed} -> ${s1.hardPressed}`)
  if (JSON.stringify(s0.activeFlags) !== JSON.stringify(s1.activeFlags)) pass('turntable rotated')
  else fail('turntable did NOT rotate')
  await page.screenshot({ path: path.join(SHOTS, `journey8-${W}x${H}-1-hard.png`) })

  // 2. steppers via touch
  const before = await state()
  await tapControl(page, 'pricePlus')
  await new Promise((r) => setTimeout(r, 200))
  const afterP = await state()
  if (afterP.price !== before.price) pass(`price + works (${before.price} -> ${afterP.price})`)
  else fail('price + did nothing')
  await tapControl(page, 'priceMinus')
  await new Promise((r) => setTimeout(r, 200))
  if ((await state()).price === before.price) pass('price − restored value')
  else fail('price − mismatch')
  await tapControl(page, 'packsPlus')
  await new Promise((r) => setTimeout(r, 200))
  const afterK = await state()
  if (Number(afterK.packs) === Number(before.packs) + 1) pass(`packs + works (${before.packs} -> ${afterK.packs})`)
  else fail(`packs + gave ${afterK.packs} from ${before.packs}`)
  await tapControl(page, 'packsMinus')
  await new Promise((r) => setTimeout(r, 200))
  if ((await state()).packs === before.packs) pass('packs − restored value')
  else fail('packs − mismatch')

  // 3. cutscene ON
  let sc = await state()
  if (!sc.cutsceneText.includes('ON')) {
    await tapControl(page, 'cutscene')
    await new Promise((r) => setTimeout(r, 200))
    sc = await state()
  }
  if (sc.cutsceneText.includes('ON')) pass('cutscene toggle ON')
  else fail('cutscene not ON: ' + sc.cutsceneText)

  // 4. VEND -> rip -> continue -> receipt -> COLLECT -> ready
  await tapControl(page, 'vend')
  const rip = await waitFor(page, `
    const el = document.querySelector('[aria-label="Reveal all cards"]')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, iw: innerWidth, ih: innerHeight }
  `, 'rip cutscene appears', 45000)
  if (rip.w > 50 && rip.h > 50 && rip.y >= -0.5 && rip.y + rip.h <= rip.ih + 0.5 && rip.x >= -0.5 && rip.x + rip.w <= rip.iw + 0.5)
    pass(`rip renders inside viewport (${rip.w.toFixed(0)}x${rip.h.toFixed(0)} @ ${rip.x.toFixed(0)},${rip.y.toFixed(0)})`)
  else fail('rip box out of viewport: ' + JSON.stringify(rip))
  await page.screenshot({ path: path.join(SHOTS, `journey8-${W}x${H}-2-rip.png`) })
  await page.touchscreen.tap(rip.x + rip.w / 2, rip.y + rip.h / 2)
  await waitFor(page, `
    return [...document.querySelectorAll('div')].some((d) => (d.textContent || '') === 'TAP TO CONTINUE') || null
  `, 'TAP TO CONTINUE', 15000)
  pass('rip fast-forwarded, TAP TO CONTINUE shown')
  await page.screenshot({ path: path.join(SHOTS, `journey8-${W}x${H}-3-ripdone.png`) })
  await page.touchscreen.tap(rip.x + rip.w / 2, rip.y + rip.h / 2)
  const rec = await waitFor(page, `
    const s = [...document.querySelectorAll('summary')].find((el) => (el.textContent || '').includes('ROUND VERIFIED'))
    if (!s) return null
    return { ok: (s.textContent || '').trim().startsWith('\\u2713'), text: (s.textContent || '').trim() }
  `, 'ROUND VERIFIED line', 15000)
  if (rec.ok) pass('receipt shows VERIFIED check')
  else fail('receipt line: ' + rec.text)
  const col = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'COLLECT')
    if (!el) return null
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    const ok = !!hit && (el === hit || el.contains(hit) || hit.contains(el))
    return { x: r.x, y: r.y, w: r.width, h: r.height, ih: innerHeight, ok, hit: hit ? (hit.className || hit.tagName) : null }
  })
  if (!col) fail('COLLECT button missing')
  else {
    if (Math.min(col.w, col.h) >= 44 && col.y >= 0 && col.y + col.h <= col.ih) pass(`COLLECT ${col.w.toFixed(0)}x${col.h.toFixed(0)} in viewport`)
    else fail('COLLECT rect ' + JSON.stringify(col))
    if (!col.ok) fail('COLLECT POINT EATEN by ' + col.hit)
  }
  await page.screenshot({ path: path.join(SHOTS, `journey8-${W}x${H}-4-settled.png`) })
  await page.touchscreen.tap(col.x + col.w / 2, col.y + col.h / 2)
  await waitFor(page, `
    const v = document.querySelector('.vend-cta')
    return v && (v.textContent || '').trim().startsWith('VEND') || null
  `, 'back to ready', 15000)
  pass('COLLECT returned to ready (VEND CTA back)')
  await page.screenshot({ path: path.join(SHOTS, `journey8-${W}x${H}-5-ready.png`) })

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
  if (failed.length) fail('failed requests: ' + failed.join(' || '))
  else pass('0 failed requests')
} catch (e) {
  fail('EXCEPTION: ' + e.message)
} finally {
  await browser.close()
  console.log(fails === 0 ? `VERDICT journey-noslots ${W}x${H}: PASS` : `VERDICT journey-noslots ${W}x${H}: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
