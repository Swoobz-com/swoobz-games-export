// _qa-bv1-static.mjs <w> <h> — no-scroll + first-paint completeness + overlay
// sweep + transform chain + slot-pick rule + backdrop sample at one viewport.
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { launch, wirePage, measureControls, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

const W = Number(process.argv[2] ?? 412)
const H = Number(process.argv[3] ?? 915)
ensureShots()

const browser = await launch()
try {
  const page = await browser.newPage()
  const { errors, failed } = wirePage(page)
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))

  const m = await measureControls(page)
  const p = m.__page
  let fails = 0
  const fail = (s) => { fails++; console.log('FAIL · ' + s) }
  const pass = (s) => console.log('PASS · ' + s)

  console.log(`== ${W}x${H} == innerW/H ${p.iw}x${p.ih} docW/H ${p.docW}x${p.docH} bodyH ${p.bodyH}`)

  // 1. no scroll
  if (p.docH === p.ih && p.bodyH <= p.ih) pass(`no vertical scroll (docH ${p.docH} === innerH ${p.ih})`)
  else fail(`SCROLL: docH ${p.docH} bodyH ${p.bodyH} vs innerH ${p.ih}`)
  if (p.docW <= p.iw) pass(`no horizontal scroll (docW ${p.docW} <= ${p.iw})`)
  else fail(`H-SCROLL: docW ${p.docW} > innerW ${p.iw}`)

  // 2. first-paint completeness + 44px + overlay + transforms
  const names = ['vend','easy','medium','hard','priceMinus','pricePlus','packsMinus','packsPlus','priceSelect','packsSelect','cutscene','help','prevMachine','nextMachine']
  for (const n of names) {
    const c = m[n]
    if (!c || c.missing) { fail(`${n}: MISSING from DOM`); continue }
    const bits = []
    if (!c.visible) bits.push('not visible')
    if (!c.inViewport) bits.push(`out of viewport rect=${JSON.stringify(c.rect)}`)
    if (c.minDim < 44) bits.push(`minDim ${c.minDim} < 44`)
    if (!c.hitOk) bits.push(`POINT EATEN by ${c.hit}`)
    const scaled = c.transforms.filter((t) => /matrix|scale/.test(t))
    if (scaled.length) bits.push(`transform ancestors: ${scaled.join(' | ')}`)
    if (bits.length) fail(`${n}: ${bits.join(' ; ')} rect=${JSON.stringify(c.rect)}`)
    else pass(`${n}: ${c.rect.w}x${c.rect.h} @ (${c.rect.x},${c.rect.y}) hit=self`)
  }

  // canvas + slot-pick rule
  console.log(`canvas: ${m.__canvas ? m.__canvas.w + 'x' + m.__canvas.h : 'MISSING'} · slot cells: ${m.__slots.count} minDim ${m.__slots.minDim}`)
  if (m.__canvas) {
    if (m.__canvas.w >= 337) {
      if (m.__slots.count === 20 && m.__slots.minDim >= 44) pass(`slot-pick offered, cells >=44 (${m.__slots.minDim})`)
      else fail(`canvas ${m.__canvas.w}>=337 but slots count=${m.__slots.count} minDim=${m.__slots.minDim}`)
    } else {
      if (m.__slots.count === 0) pass(`canvas ${m.__canvas.w} < 337 and slot-pick NOT offered (rule holds)`)
      else fail(`canvas ${m.__canvas.w} < 337 but slot-pick STILL OFFERED (${m.__slots.count} cells, minDim ${m.__slots.minDim})`)
    }
  } else fail('canvas missing')

  // backdrop: room layer present + screenshot pixel sample at the margins
  const shot = path.join(SHOTS, `static-${W}x${H}.png`)
  await page.screenshot({ path: shot })
  const png = PNG.sync.read(fs.readFileSync(shot))
  const sample = (fx, fy) => {
    const x = Math.floor(png.width * fx), y = Math.floor(png.height * fy)
    const i = (png.width * y + x) << 2
    return png.data[i] + png.data[i + 1] + png.data[i + 2]
  }
  const pts = [[0.02, 0.35], [0.98, 0.35], [0.02, 0.6], [0.98, 0.6], [0.5, 0.02]]
  const sums = pts.map(([fx, fy]) => sample(fx, fy))
  const litCount = sums.filter((s) => s > 20).length
  console.log('backdrop margin samples (r+g+b):', sums.join(','))
  if (litCount >= 3) pass('backdrop margins show scene (not pure black)')
  else fail(`backdrop reads black at margins: ${sums.join(',')}`)

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
  if (failed.length) fail('failed requests: ' + failed.join(' || '))
  else pass('0 failed requests')

  console.log('shot: ' + shot)
  console.log(fails === 0 ? `VERDICT ${W}x${H}: PASS` : `VERDICT ${W}x${H}: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
} finally {
  await browser.close()
}
