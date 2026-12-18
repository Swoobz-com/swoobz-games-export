// _qa-bv10-f6-codes.mjs — F6 slot-code panel verify (BLIND, 0831).
// Desktop 1280x800: keypad geometry (>=44px), A->1 selects A1 on the glass,
// FIFO cap at packCount, CLEAR, physical keyboard, no overlay collisions.
// Portrait 390x844: glass-cell taps write LED codes, CLEAR, LED >=12px.
import path from 'node:path'
import { launch, wirePage, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

ensureShots()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL · ' + s) }
const pass = (s) => console.log('PASS · ' + s)

const LED = `(document.querySelector('.vend-led') ? document.querySelector('.vend-led').textContent.trim() : null)`
const CELLS = `([...document.querySelectorAll('.vend-slot-cell[aria-pressed="true"]')].map((c) => c.getAttribute('aria-label').replace('Select slot ','')).join(','))`

async function clickCenter(page, pt, touch) {
  if (touch) await page.touchscreen.tap(pt.cx, pt.cy)
  else await page.mouse.click(pt.cx, pt.cy)
}

async function findPt(page, expr, label) {
  const pt = await page.evaluate(`(() => {
    const el = ${expr}
    if (!el) return null
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const hit = document.elementFromPoint(cx, cy)
    const ok = !!hit && (el === hit || el.contains(hit) || hit.contains(el))
    return { cx, cy, ok, hit: hit ? (hit.getAttribute('aria-label') || hit.className || hit.tagName) : null, w: r.width, h: r.height }
  })()`)
  if (!pt) throw new Error('missing: ' + label)
  if (!pt.ok) throw new Error('POINT EATEN at ' + label + ' by ' + pt.hit)
  return pt
}
const KEY = (t) => `[...document.querySelectorAll('.vend-key')].find((b) => (b.textContent || '').trim() === '${t}')`
const CELL = (code) => `document.querySelector('.vend-slot-cell[aria-label="Select slot ${code}"]')`

const browser = await launch()
try {
  // ── DESKTOP ───────────────────────────────────────────────────────────────
  {
    console.log('== DESKTOP 1280x800 ==')
    const page = await browser.newPage()
    const { errors } = wirePage(page)
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 1200))

    // 0. where does the panel sit vs the fold? (F6 desktop keypad is allowed
    // below the fold — the fold law is F8/LAST VENDS — but record it.)
    const panelPos = await page.evaluate(`(() => {
      const p = document.querySelector('.vend-codepanel')
      const r = p.getBoundingClientRect()
      return { top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), ih: innerHeight, docH: document.documentElement.scrollHeight }
    })()`)
    console.log('codepanel rect:', JSON.stringify(panelPos))
    await page.evaluate(`document.querySelector('.vend-codepanel').scrollIntoView({ block: 'center' })`)
    await new Promise((r) => setTimeout(r, 400))

    // 1. keypad geometry + collision
    const keys = await page.evaluate(`(() => [...document.querySelectorAll('.vend-key')].map((b) => {
      const r = b.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      const ok = !!hit && (b === hit || b.contains(hit) || hit.contains(b))
      return { t: (b.textContent || '').trim(), w: +r.width.toFixed(1), h: +r.height.toFixed(1), min: +Math.min(r.width, r.height).toFixed(1), ok, hit: ok ? 'self' : (hit && (hit.className || hit.tagName)), inVp: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth }
    }))()`)
    console.log('keys:', keys.map((k) => `${k.t}:${k.w}x${k.h}${k.ok ? '' : ' EATEN by ' + k.hit}${k.inVp ? '' : ' OFFSCREEN'}`).join(' '))
    if (keys.length >= 10 && keys.every((k) => k.min >= 44 && k.ok && k.inVp)) pass(`keypad: ${keys.length} keys, all >=44px, in-viewport, hit=self (min ${Math.min(...keys.map((k) => k.min))})`)
    else fail('keypad geometry/collision: ' + JSON.stringify(keys.filter((k) => k.min < 44 || !k.ok || !k.inVp)))

    // 2. A then 1 → A1
    await clickCenter(page, await findPt(page, KEY('A'), 'key A'))
    const aPressed = await page.evaluate(`(${KEY('A')}).getAttribute('aria-pressed')`)
    const ledMid = await page.evaluate(LED)
    await clickCenter(page, await findPt(page, KEY('1'), 'key 1'))
    await new Promise((r) => setTimeout(r, 250))
    const led1 = await page.evaluate(LED)
    const cells1 = await page.evaluate(CELLS)
    if (aPressed === 'true' && ledMid === 'A_' && led1 === 'A1' && cells1 === 'A1') pass(`keypad A→1: key A aria-pressed, LED "A_"→"A1", glass cell A1 aria-pressed`)
    else fail(`keypad A→1: aPressed=${aPressed} ledMid="${ledMid}" led="${led1}" cells="${cells1}"`)

    // 3. FIFO cap at packCount (default 3): add B2, C3 then D4 → A1 drops
    for (const [row, col] of [['B', '2'], ['C', '3']]) {
      await clickCenter(page, await findPt(page, KEY(row), 'key ' + row))
      await clickCenter(page, await findPt(page, KEY(col), 'key ' + col))
    }
    const led3 = await page.evaluate(LED)
    await clickCenter(page, await findPt(page, KEY('D'), 'key D'))
    await clickCenter(page, await findPt(page, KEY('4'), 'key 4'))
    await new Promise((r) => setTimeout(r, 250))
    const led4 = await page.evaluate(LED)
    const cells4 = await page.evaluate(CELLS)
    if (led3 === 'A1 · B2 · C3' && led4 === 'B2 · C3 · D4' && !cells4.includes('A1') && cells4.includes('D4')) {
      pass(`FIFO cap 3: "${led3}" + D4 → "${led4}" (A1 dropped, glass agrees: ${cells4})`)
    } else fail(`FIFO: led3="${led3}" led4="${led4}" cells="${cells4}"`)

    // 4. CLEAR
    await clickCenter(page, await findPt(page, KEY('CLEAR'), 'CLEAR'))
    await new Promise((r) => setTimeout(r, 250))
    const ledC = await page.evaluate(LED)
    const cellsC = await page.evaluate(CELLS)
    if (ledC === 'ENTER CODE' && cellsC === '') pass('CLEAR: LED "ENTER CODE", 0 glass cells pressed')
    else fail(`CLEAR: led="${ledC}" cells="${cellsC}"`)

    // 5. physical keyboard a→2 (lowercase must work), then d→5
    await page.keyboard.press('a')
    await page.keyboard.press('2')
    await page.keyboard.press('d')
    await page.keyboard.press('5')
    await new Promise((r) => setTimeout(r, 250))
    const ledK = await page.evaluate(LED)
    const cellsK = await page.evaluate(CELLS)
    if (ledK === 'A2 · D5' && cellsK.includes('A2') && cellsK.includes('D5')) pass(`physical keyboard: a,2,d,5 → LED "${ledK}"`)
    else fail(`physical keyboard: led="${ledK}" cells="${cellsK}"`)

    // 6. help modal open: keys must NOT punch codes; modal must not collide
    await page.evaluate(`window.scrollTo(0, 0)`)
    await new Promise((r) => setTimeout(r, 300))
    await clickCenter(page, await findPt(page, `document.querySelector('button[aria-label="How it works"]')`, 'help'))
    await new Promise((r) => setTimeout(r, 400))
    await page.keyboard.press('b')
    await page.keyboard.press('3')
    await new Promise((r) => setTimeout(r, 250))
    const ledH = await page.evaluate(LED)
    if (ledH === 'A2 · D5') pass('help modal open: keyboard codes suppressed (LED unchanged)')
    else fail(`help modal open: LED moved to "${ledH}"`)
    await page.screenshot({ path: path.join(SHOTS, 'f6-desktop-help-open.png') })
    await page.keyboard.press('Escape')
    await new Promise((r) => setTimeout(r, 300))
    const helpGone = await page.evaluate(`!document.querySelector('button[aria-label="How it works"][aria-expanded="true"]')`)
    if (!helpGone) {
      // close by clicking the toggle again
      await clickCenter(page, await findPt(page, `document.querySelector('button[aria-label="How it works"]')`, 'help'))
    }
    // clear for a clean shot
    await clickCenter(page, await findPt(page, KEY('CLEAR'), 'CLEAR'))
    await page.screenshot({ path: path.join(SHOTS, 'f6-desktop-panel.png') })
    if (errors.length) fail('desktop console errors: ' + errors.join(' || '))
    else pass('desktop 0 console errors')
    await page.close()
  }

  // ── PORTRAIT ──────────────────────────────────────────────────────────────
  {
    console.log('\n== PORTRAIT 390x844 ==')
    const page = await browser.newPage()
    const { errors } = wirePage(page)
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 1200))

    const hasKeypad = await page.evaluate(`!!document.querySelector('.vend-codepanel')`)
    console.log('portrait keypad panel present:', hasKeypad, '(desktop-only per spec)')

    // glass taps → LED
    await clickCenter(page, await findPt(page, CELL('A1'), 'cell A1'), true)
    await new Promise((r) => setTimeout(r, 250))
    const ledA = await page.evaluate(LED)
    await clickCenter(page, await findPt(page, CELL('B3'), 'cell B3'), true)
    await new Promise((r) => setTimeout(r, 250))
    const ledB = await page.evaluate(LED)
    const cellsB = await page.evaluate(CELLS)
    if (ledA === 'A1' && ledB === 'A1 · B3' && cellsB === 'A1,B3') pass(`glass taps: A1 → "${ledA}", +B3 → "${ledB}" (cells ${cellsB})`)
    else fail(`glass taps: ledA="${ledA}" ledB="${ledB}" cells="${cellsB}"`)

    // LED legibility + geometry
    const ledStyle = await page.evaluate(`(() => {
      const el = document.querySelector('.vend-led')
      const cs = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return { fs: parseFloat(cs.fontSize), color: cs.color, inVp: r.top >= 0 && r.bottom <= innerHeight, w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
    })()`)
    if (ledStyle.fs >= 12 && ledStyle.inVp) pass(`LED readout: ${ledStyle.fs}px, in-viewport (${ledStyle.w}x${ledStyle.h})`)
    else fail(`LED readout: ${JSON.stringify(ledStyle)}`)
    await page.screenshot({ path: path.join(SHOTS, 'f6-portrait-codes.png') })

    // CLEAR
    const clr = await findPt(page, `[...document.querySelectorAll('.vend-key-clear')].find((b) => b.offsetParent)`, 'portrait CLEAR')
    console.log(`portrait CLEAR key: ${clr.w.toFixed(1)}x${clr.h.toFixed(1)}`)
    await clickCenter(page, clr, true)
    await new Promise((r) => setTimeout(r, 250))
    const ledC = await page.evaluate(LED)
    const cellsC = await page.evaluate(CELLS)
    if (ledC === 'ENTER CODE' && cellsC === '') pass('portrait CLEAR: LED "ENTER CODE", 0 cells pressed')
    else fail(`portrait CLEAR: led="${ledC}" cells="${cellsC}"`)

    if (errors.length) fail('portrait console errors: ' + errors.join(' || '))
    else pass('portrait 0 console errors')
    await page.close()
  }
} catch (e) {
  fail('EXCEPTION: ' + (e.stack || e.message))
} finally {
  await browser.close()
  console.log(fails === 0 ? '\nVERDICT F6: PASS' : `\nVERDICT F6: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
