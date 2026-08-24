// Mobile-touch QA of the OPTIONAL slot-pick feature (commits d6e8dc8..f92f8ec):
// 20 DOM hit-cells over the glass, codes A1..D5, cyan glow, hint bar
// "PICK YOUR SLOTS · OPTIONAL" + CLEAR. Real CDP touch taps (Input.dispatchTouchEvent
// via page.touchscreen), DPR-correct. Fresh file per learning 1 (never -replace).
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5297/'
const OUT = 'shots-mt-slotsel'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const findings = []
const log = (s) => { findings.push(s); console.log(s) }

const VIEWPORTS = [
  { tag: 'pixel7-portrait', width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  { tag: 'pixel7-landscape', width: 915, height: 412, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  { tag: 'iphone14pro-portrait', width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { tag: 'iphone14pro-landscape', width: 852, height: 393, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
]

// All 20 codes, shelf-major (A=top..D=bottom, 1..5 left->right).
const CODES = []
for (const s of ['A', 'B', 'C', 'D']) for (let i = 1; i <= 5; i++) CODES.push(`${s}${i}`)

async function cellRects(page) {
  return page.evaluate((codes) => {
    const out = {}
    for (const c of codes) {
      const el = document.querySelector(`[aria-label="Select slot ${c}"]`)
      if (!el) { out[c] = null; continue }
      const r = el.getBoundingClientRect()
      out[c] = { x: +r.left.toFixed(2), y: +r.top.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) }
    }
    return out
  }, CODES)
}

async function ariaPressedMap(page) {
  return page.evaluate((codes) => {
    const out = {}
    for (const c of codes) {
      const el = document.querySelector(`[aria-label="Select slot ${c}"]`)
      out[c] = el ? el.getAttribute('aria-pressed') : 'MISSING'
    }
    return out
  }, CODES)
}

async function selectedOnly(page) {
  const m = await ariaPressedMap(page)
  return Object.entries(m).filter(([, v]) => v === 'true').map(([k]) => k)
}

async function clearAllSelections(page, rects) {
  // Direct state reset via CLEAR button if present, else tap each selected cell off.
  const sel = await selectedOnly(page)
  for (const c of sel) {
    const r = rects[c]
    if (r) await page.touchscreen.tap(r.x + r.w / 2, r.y + r.h / 2)
    await sleep(60)
  }
}

async function ensureReady(page) {
  // Turn cutscene off (deterministic), make sure we are on EASY / ready phase.
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')]
    const cutBtn = btns.find((b) => b.textContent.includes('CUTSCENE'))
    if (cutBtn && cutBtn.textContent.includes('ON')) cutBtn.click()
  })
  await sleep(200)
}

async function getRailHintRects(page) {
  return page.evaluate(() => {
    const spans = [...document.querySelectorAll('span')]
    const hint = spans.find((s) => s.textContent.trim() === 'PICK YOUR SLOTS · OPTIONAL')
    const clearBtn = document.querySelector('[aria-label="Clear slot selection"]')
    const hr = hint ? hint.getBoundingClientRect() : null
    const cr = clearBtn ? clearBtn.getBoundingClientRect() : null
    return {
      hint: hr ? { x: +hr.left.toFixed(1), y: +hr.top.toFixed(1), w: +hr.width.toFixed(1), h: +hr.height.toFixed(1) } : null,
      clear: cr ? { x: +cr.left.toFixed(1), y: +cr.top.toFixed(1), w: +cr.width.toFixed(1), h: +cr.height.toFixed(1) } : null,
    }
  })
}

async function firstPaintControlRects(page) {
  return page.evaluate(() => {
    const q = (sel) => document.querySelector(sel)
    const stage = document.querySelector('.vend-stage')
    const cta = document.querySelector('.vend-cta')
    const priceSel = q('[aria-label="Pack price"]')
    const packsSel = q('[aria-label="Packs this vend"]')
    const rectOf = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
    }
    return {
      turntable: rectOf(stage),
      cta: rectOf(cta),
      priceStepper: rectOf(priceSel),
      packsStepper: rectOf(packsSel),
      docScrollHeight: document.documentElement.scrollHeight,
      viewportH: window.innerHeight,
    }
  })
}

const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1000,1000'] })

async function run(vp) {
  const page = await browser.newPage()
  await page.setViewport(vp)
  const errors = []
  const failedReq = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
  page.on('requestfailed', (r) => failedReq.push(`${r.url()} ${r.failure()?.errorText}`))
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(1000)
  await ensureReady(page)

  log(`\n======== ${vp.tag} (${vp.width}x${vp.height} dpr${vp.deviceScaleFactor}) ========`)

  // ---- Check 5: no layout shift — first-paint control rects ----
  const fp = await firstPaintControlRects(page)
  log(`[${vp.tag}] CHECK5 first-paint rects: ${JSON.stringify(fp)}`)
  const isLandscape = vp.width > vp.height
  let check5 = 'PASS'
  if (isLandscape) {
    // All four primary controls (stage/CTA/price/packs) must fit within the fold
    // at first paint per HANDOFF 4c (852x393 / 915x412).
    const controls = [fp.turntable, fp.cta, fp.priceStepper, fp.packsStepper]
    for (const c of controls) {
      if (!c) { check5 = 'FAIL — a primary control not found'; break }
      if (c.y + c.h > vp.height + 2) { check5 = `FAIL — control bottom ${(c.y + c.h).toFixed(1)} exceeds fold ${vp.height}`; break }
    }
  } else {
    if (!fp.turntable || !fp.cta) check5 = 'FAIL — turntable/CTA not found'
  }
  log(`[${vp.tag}] CHECK5 verdict: ${check5}`)

  // ---- Check 1: runtime-measure all 20 cell rects ----
  const rects = await cellRects(page)
  log(`[${vp.tag}] CHECK1 cell rects: ${JSON.stringify(rects)}`)
  const under44 = Object.entries(rects).filter(([, r]) => r && (r.w < 44 || r.h < 44)).map(([c]) => c)
  log(`[${vp.tag}] CHECK1 cells under 44px: ${under44.length ? under44.join(',') : 'NONE'}`)
  // Gutter/overlap check: adjacent columns in the same shelf row, adjacent shelves in the same col.
  const gutterIssues = []
  for (const s of ['A', 'B', 'C', 'D']) {
    for (let i = 1; i < 5; i++) {
      const r1 = rects[`${s}${i}`], r2 = rects[`${s}${i + 1}`]
      if (!r1 || !r2) continue
      const gap = r2.x - (r1.x + r1.w)
      if (gap > 6) gutterIssues.push(`${s}${i}-${s}${i + 1} horiz gap ${gap.toFixed(1)}px`)
      if (gap < -1) gutterIssues.push(`${s}${i}-${s}${i + 1} OVERLAP ${(-gap).toFixed(1)}px`)
    }
  }
  const shelves = ['A', 'B', 'C', 'D']
  for (let i = 0; i < 3; i++) {
    for (let col = 1; col <= 5; col++) {
      const r1 = rects[`${shelves[i]}${col}`], r2 = rects[`${shelves[i + 1]}${col}`]
      if (!r1 || !r2) continue
      const gap = r2.y - (r1.y + r1.h)
      if (gap > 12) gutterIssues.push(`${shelves[i]}${col}-${shelves[i + 1]}${col} vert gap ${gap.toFixed(1)}px`)
      if (gap < -1) gutterIssues.push(`${shelves[i]}${col}-${shelves[i + 1]}${col} OVERLAP ${(-gap).toFixed(1)}px`)
    }
  }
  log(`[${vp.tag}] CHECK1 gutter/overlap findings: ${gutterIssues.length ? gutterIssues.join(' | ') : 'NONE (clean adjacency)'}`)

  // ---- Check 3: code tags readable — screenshot ----
  await page.screenshot({ path: `${OUT}/${vp.tag}-1-codes.png` })
  log(`[${vp.tag}] CHECK3 screenshot saved: ${OUT}/${vp.tag}-1-codes.png (VIEW to confirm readability)`)

  // ---- Check 2: real TOUCH taps, 6+ cells spread (corners + center) ----
  const probeCells = ['A1', 'A5', 'D1', 'D5', 'B3', 'C3']
  const tapResults = []
  for (const c of probeCells) {
    const r = rects[c]
    if (!r) { tapResults.push(`${c}: MISSING`); continue }
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2
    await page.touchscreen.tap(cx, cy)
    await sleep(150)
    const pressed = await ariaPressedMap(page)
    const onlyThis = Object.entries(pressed).filter(([, v]) => v === 'true').map(([k]) => k)
    const ok = onlyThis.length === 1 && onlyThis[0] === c
    tapResults.push(`${c}: tap(${cx.toFixed(1)},${cy.toFixed(1)}) -> selected=${JSON.stringify(onlyThis)} ${ok ? 'PASS' : 'FAIL'}`)
    // untoggle for next iteration (tap again)
    await page.touchscreen.tap(cx, cy)
    await sleep(120)
  }
  log(`[${vp.tag}] CHECK2 center taps:\n  ${tapResults.join('\n  ')}`)
  const check2centerFail = tapResults.some((t) => t.includes('FAIL') || t.includes('MISSING'))

  // ---- Check 2 (edge adjacency): tap 4px inside shared edges of adjacent cells ----
  const edgePairs = [
    ['A1', 'A2', 'h'], ['B2', 'B3', 'h'], ['C4', 'C5', 'h'], ['D1', 'D2', 'h'],
    ['A1', 'B1', 'v'], ['A3', 'B3', 'v'], ['B5', 'C5', 'v'], ['C1', 'D1', 'v'],
  ]
  const edgeResults = []
  for (const [c1, c2, axis] of edgePairs) {
    const r1 = rects[c1], r2 = rects[c2]
    if (!r1 || !r2) { edgeResults.push(`${c1}/${c2}: MISSING`); continue }
    let p1x, p1y, p2x, p2y
    if (axis === 'h') {
      const boundary = r1.x + r1.w // ~= r2.x
      p1x = boundary - 4; p1y = r1.y + r1.h / 2
      p2x = boundary + 4; p2y = r2.y + r2.h / 2
    } else {
      const boundary = r1.y + r1.h
      p1x = r1.x + r1.w / 2; p1y = boundary - 4
      p2x = r2.x + r2.w / 2; p2y = boundary + 4
    }
    // Guarantee a clean slate before each side of each pair — don't rely on a
    // re-tap-same-point untoggle (which itself needs correct registration and
    // would otherwise let mis-registration residue cascade into later pairs).
    await clearAllSelections(page, rects)
    await page.touchscreen.tap(p1x, p1y); await sleep(150)
    let pressed = await ariaPressedMap(page)
    let sel1 = Object.entries(pressed).filter(([, v]) => v === 'true').map(([k]) => k)
    const side1ok = sel1.length === 1 && sel1[0] === c1
    await clearAllSelections(page, rects)
    await page.touchscreen.tap(p2x, p2y); await sleep(150)
    pressed = await ariaPressedMap(page)
    let sel2 = Object.entries(pressed).filter(([, v]) => v === 'true').map(([k]) => k)
    const side2ok = sel2.length === 1 && sel2[0] === c2
    await clearAllSelections(page, rects)
    edgeResults.push(`${c1}|${c2} (${axis}) side1@(${p1x.toFixed(1)},${p1y.toFixed(1)})->${side1ok ? 'PASS' : 'FAIL sel=' + JSON.stringify(sel1)} side2@(${p2x.toFixed(1)},${p2y.toFixed(1)})->${side2ok ? 'PASS' : 'FAIL sel=' + JSON.stringify(sel2)}`)
  }
  log(`[${vp.tag}] CHECK2 edge-adjacency taps:\n  ${edgeResults.join('\n  ')}`)
  const check2edgeFail = edgeResults.some((t) => t.includes('FAIL') || t.includes('MISSING'))

  // make sure clean before hint-bar test
  await clearAllSelections(page, rects)

  // ---- Check 4: hint bar + CLEAR reachable, >=28px, touch works ----
  await page.touchscreen.tap(rects['A1'].x + rects['A1'].w / 2, rects['A1'].y + rects['A1'].h / 2)
  await sleep(150)
  const hintRects = await getRailHintRects(page)
  log(`[${vp.tag}] CHECK4 hint/clear rects: ${JSON.stringify(hintRects)}`)
  let check4 = 'PASS'
  if (!hintRects.clear) check4 = 'FAIL — CLEAR button not found after selecting a slot'
  else if (hintRects.clear.h < 28) check4 = `FAIL — CLEAR height ${hintRects.clear.h} < 28px`
  else {
    await page.touchscreen.tap(hintRects.clear.x + hintRects.clear.w / 2, hintRects.clear.y + hintRects.clear.h / 2)
    await sleep(200)
    const sel = await selectedOnly(page)
    if (sel.length !== 0) check4 = `FAIL — CLEAR touch tap did not clear selection (still selected: ${sel.join(',')})`
  }
  log(`[${vp.tag}] CHECK4 verdict: ${check4}`)

  // ---- Check 6: selection glow does not intercept scroll — swipe over glass ----
  const before = await page.evaluate(() => window.scrollY)
  // swipe from a mid-glass cell upward (simulate scroll gesture) using touchscreen down/move/up
  const swipeStart = rects['B3']
  const sx = swipeStart.x + swipeStart.w / 2, sy = swipeStart.y + swipeStart.h / 2
  await page.touchscreen.touchStart(sx, sy)
  for (let i = 1; i <= 6; i++) {
    await page.touchscreen.touchMove(sx, sy - i * 25)
    await sleep(16)
  }
  await page.touchscreen.touchEnd()
  await sleep(250)
  const after = await page.evaluate(() => window.scrollY)
  // Also verify the swipe did NOT select the cell it started on (a scroll gesture must not register as a tap-select).
  const selAfterSwipe = await selectedOnly(page)
  let check6
  if (before === after) {
    // No scroll happened either because page is short (nothing to scroll) or swipe was blocked.
    const docH = await page.evaluate(() => document.documentElement.scrollHeight)
    const vpH = vp.height
    if (docH <= vpH + 4) check6 = `PASS (page not scrollable at this viewport: docH=${docH} vpH=${vpH}) — swipe-selected: ${JSON.stringify(selAfterSwipe)}`
    else check6 = `FAIL — page IS scrollable (docH=${docH} vpH=${vpH}) but swipe over glass produced no scroll (before=${before} after=${after})`
  } else {
    check6 = `PASS — scrollY moved ${before} -> ${after}; swipe-selected: ${JSON.stringify(selAfterSwipe)}`
  }
  log(`[${vp.tag}] CHECK6 swipe-scroll verdict: ${check6}`)
  // scroll back to top for cleanliness
  await page.evaluate(() => window.scrollTo(0, 0))
  await clearAllSelections(page, rects)

  log(`[${vp.tag}] CHECK7 console/page errors: ${errors.length}`)
  errors.forEach((e) => log('   ERR ' + e))
  log(`[${vp.tag}] CHECK7 failed requests: ${failedReq.length}`)
  failedReq.forEach((e) => log('   REQ ' + e))

  await page.close()
  return {
    tag: vp.tag,
    under44,
    gutterIssues,
    check2centerFail,
    check2edgeFail,
    check4,
    check5,
    check6,
    consoleErrors: errors.length,
    failedReq: failedReq.length,
  }
}

const summary = []
try {
  for (const vp of VIEWPORTS) {
    const r = await run(vp)
    summary.push(r)
  }
  fs.writeFileSync(`${OUT}/findings.txt`, findings.join('\n'))
  fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2))
  console.log('\n\n==== SUMMARY ====')
  console.log(JSON.stringify(summary, null, 2))
} finally {
  await browser.close()
}
