// _qa-bv6-liveresize.mjs — live resize WITHOUT reload:
// 412x915: make 2 slot picks -> resize 360x740: cells gone, picks cleared,
// hint+CLEAR hidden, no scroll -> resize back 412x915: cells return >=44, 0 stale picks.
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
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))

  const snap = () => page.evaluate(() => {
    const cells = [...document.querySelectorAll('.vend-slot-cell')]
    const sel = cells.filter((c) => c.getAttribute('aria-pressed') === 'true')
    const isVis = (el) => {
      if (!el) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none'
    }
    const clearBtn = document.querySelector('button[aria-label="Clear slot selection"]')
    const hint = [...document.querySelectorAll('div,span,p')].find((el) => /pick.*slot|slot.*pick/i.test((el.textContent || '')) && el.children.length === 0)
    return {
      cellCount: cells.length,
      cellMin: cells.length ? Math.min(...cells.map((c) => { const r = c.getBoundingClientRect(); return Math.min(r.width, r.height) })) : null,
      selected: sel.length,
      selectedCodes: sel.map((c) => c.getAttribute('aria-label')),
      clearVisible: isVis(clearBtn),
      hintVisible: isVis(hint || null),
      hintText: hint ? hint.textContent.trim().slice(0, 60) : null,
      docH: document.documentElement.scrollHeight, ih: innerHeight,
    }
  })

  // 1. two picks at 412x915 via real touch
  const tapCell = async (code) => {
    const pt = await page.evaluate((c) => {
      const el = document.querySelector(`button[aria-label="Select slot ${c}"]`)
      if (!el) return { missing: true }
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2
      const hit = document.elementFromPoint(cx, cy)
      const ok = !!hit && (el === hit || el.contains(hit) || hit.contains(el))
      return { cx, cy, ok, hit: hit ? (hit.getAttribute('aria-label') || hit.className || hit.tagName) : null }
    }, code)
    if (pt.missing) { fail('cell missing: ' + code); return }
    if (!pt.ok) { fail('cell point eaten: ' + code + ' by ' + pt.hit); return }
    await page.touchscreen.tap(pt.cx, pt.cy)
    await new Promise((r) => setTimeout(r, 250))
  }
  await tapCell('A2')
  await tapCell('C4')
  let s = await snap()
  if (s.selected === 2) pass('2 slot picks made at 412x915 (' + s.selectedCodes.join(', ') + ')')
  else fail('picks at 412x915: ' + s.selected)
  await page.screenshot({ path: path.join(SHOTS, 'liveresize-1-picks-412x915.png') })

  // 2. shrink to 360x740 WITHOUT reload
  await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await new Promise((r) => setTimeout(r, 900))
  s = await snap()
  if (s.cellCount === 0) pass('cells gone after shrink (count 0)')
  else fail(`cells remain after shrink: ${s.cellCount} min ${s.cellMin}`)
  if (s.selected === 0) pass('picks cleared on shrink')
  else fail(`stale picks after shrink: ${s.selected} (${s.selectedCodes.join(',')})`)
  if (!s.clearVisible) pass('CLEAR hidden after shrink')
  else fail('CLEAR still visible after shrink')
  if (!s.hintVisible) pass('slot-pick hint hidden after shrink')
  else fail('hint still visible after shrink: ' + s.hintText)
  if (s.docH === s.ih) pass(`no scroll after shrink (docH ${s.docH})`)
  else fail(`scroll after shrink: docH ${s.docH} vs ih ${s.ih}`)
  await page.screenshot({ path: path.join(SHOTS, 'liveresize-2-shrunk-360x740.png') })

  // 3. grow back to 412x915
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await new Promise((r) => setTimeout(r, 900))
  s = await snap()
  if (s.cellCount === 20 && s.cellMin >= 44) pass(`cells returned after grow (20 cells, min ${s.cellMin.toFixed(1)})`)
  else fail(`cells after grow: ${s.cellCount} min ${s.cellMin}`)
  if (s.selected === 0) pass('0 stale picks after grow')
  else fail(`stale picks after grow: ${s.selected} (${s.selectedCodes.join(',')})`)
  if (s.docH === s.ih) pass('no scroll after grow')
  else fail(`scroll after grow: docH ${s.docH} vs ih ${s.ih}`)
  await page.screenshot({ path: path.join(SHOTS, 'liveresize-3-grown-412x915.png') })

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
  if (failed.length) fail('failed requests: ' + failed.join(' || '))
} catch (e) {
  fail('EXCEPTION: ' + e.message)
} finally {
  await browser.close()
  console.log(fails === 0 ? 'VERDICT liveresize: PASS' : `VERDICT liveresize: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
