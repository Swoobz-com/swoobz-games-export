// _qa-bv12-cutscene.mjs <w> <h> — round-B cutscene choreography verify.
// Samples the rip DOM at ~120ms: anticipation ring BEFORE the tear, staggered
// flip delays, no stuck (mis-sized) cards at rest, SKIP in-fold, gold freeze
// (opportunistic), reduced-motion skips all beats. 0 console errors.
import path from 'node:path'
import { launch, wirePage, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

const W = Number(process.argv[2] ?? 390)
const H = Number(process.argv[3] ?? 844)
const MOBILE = W < 900
ensureShots()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL · ' + s) }
const pass = (s) => console.log('PASS · ' + s)

const SAMPLE = `(() => {
  const root = document.querySelector('[aria-label="Reveal all cards"]')
  const out = { cut: !!root }
  if (!root) {
    out.collect = !![...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'COLLECT')
    return out
  }
  out.anticipate = !!root.querySelector('.rip-anticipate')
  out.tear = !!(root.querySelector('.rip-lip-tear') || root.querySelector('.rip-seam'))
  out.freeze = !!root.querySelector('.rip-freeze-hold')
  const beats = [...root.querySelectorAll('.rip-hit, .rip-deflate')]
  out.beats = beats.length
  out.beatDelays = beats.map((b) => getComputedStyle(b).animationDelay)
  const skip = [...root.querySelectorAll('button')].find((b) => (b.textContent || '').includes('SKIP'))
  if (skip) {
    const r = skip.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    out.skip = { x: +r.x.toFixed(0), y: +r.y.toFixed(0), w: +r.width.toFixed(0), h: +r.height.toFixed(0), inVp: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, hitOk: !!hit && (skip === hit || skip.contains(hit)) }
  }
  // card wrappers: children of the grid box (the div holding perspective cells)
  const grid = root.querySelector('div[class=""], div:not([class])') // fallback below
  const cards = beats.length ? beats.map((b) => b.parentElement) : []
  out.cardRects = cards.map((c) => { const r = c.getBoundingClientRect(); return [+r.width.toFixed(1), +r.height.toFixed(1)] })
  // rest-state card faces (any stage): all direct grid children
  const gold = root.querySelectorAll('.rip-rays').length
  out.goldCards = gold
  return out
})()`

const REST = `(() => {
  const root = document.querySelector('[aria-label="Reveal all cards"]')
  if (!root) return null
  // card cells: divs with an inline 3D perspective AND grid coordinates
  // (the beat wrapper also carries perspective but uses inset, not left/top)
  const cells = [...root.querySelectorAll('div')].filter((d) => d.style.perspective && d.style.left !== '' && d.style.top !== '')
  if (!cells.length) return null
  // offsetWidth/Height are layout sizes (transform-independent); the rest
  // tilt (rotate ~1deg) legitimately varies the AABB, so decompose the
  // transform and compare the SCALE component instead.
  return cells.map((cell) => {
    const cs = getComputedStyle(cell)
    let scale = 1
    const m = cs.transform.match(new RegExp('matrix[(]([-0-9.e]+), ([-0-9.e]+),'))
    if (m) scale = +Math.hypot(parseFloat(m[1]), parseFloat(m[2])).toFixed(3)
    const inner = cell.firstElementChild
    const ics = inner ? getComputedStyle(inner) : null
    return { w: cell.offsetWidth, h: cell.offsetHeight, scale, anim: ics ? ics.animationName : null, innerT: ics ? ics.transform : null }
  })
})()`

async function tap(page, x, y) { if (MOBILE) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y) }

async function runRip(page, label, { grabRest = true } = {}) {
  const pt = await page.evaluate(`(() => { const r = document.querySelector('.vend-cta').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
  await tap(page, pt.x, pt.y)
  const t0 = Date.now()
  const timeline = []
  let restRects = null
  let shotDone = false
  for (;;) {
    const s = await page.evaluate(SAMPLE)
    s.t = Date.now() - t0
    timeline.push(s)
    if (!s.cut && s.collect) break
    // once the choreography is over (>=14s), record rest geometry then continue
    if (s.cut && s.t > 14000 && grabRest && !restRects) {
      restRects = await page.evaluate(REST)
      await page.screenshot({ path: path.join(SHOTS, `cut-${label}-rest-${W}x${H}.png`) })
      shotDone = true
      const c = await page.evaluate(`(() => { const el = document.querySelector('[aria-label="Reveal all cards"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 40 } })()`)
      await tap(page, c.x, c.y)
      await new Promise((r) => setTimeout(r, 400))
      const again = await page.evaluate(SAMPLE)
      if (again.cut) { const c2 = await page.evaluate(`(() => { const el = document.querySelector('[aria-label="Reveal all cards"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 40 } })()`); await tap(page, c2.x, c2.y) }
    }
    if (s.t > 40000) { fail(label + ': timeout'); break }
    await new Promise((r) => setTimeout(r, 120))
  }
  // collect
  const cpt = await page.evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'COLLECT'); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
  await tap(page, cpt.x, cpt.y)
  await new Promise((r) => setTimeout(r, 600))
  return { timeline, restRects }
}

const browser = await launch()
try {
  const page = await browser.newPage()
  const { errors, failed } = wirePage(page)
  await page.setViewport({ width: W, height: H, deviceScaleFactor: MOBILE ? 2 : 1, isMobile: MOBILE, hasTouch: MOBILE })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))
  const cutText = await page.evaluate(`document.querySelector('button[aria-label="Toggle pack-rip cutscene"]').textContent`)
  if (!/ON/.test(cutText)) {
    const p = await page.evaluate(`(() => { const b = document.querySelector('button[aria-label="Toggle pack-rip cutscene"]'); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
    await tap(page, p.x, p.y)
  }

  let sawGoldFreezeEvidence = false
  for (let round = 0; round < 2; round++) {
    console.log(`\n-- rip round ${round} @ ${W}x${H} --`)
    const { timeline, restRects } = await runRip(page, 'r' + round)
    const tAnticipate = timeline.find((s) => s.anticipate)
    const tTear = timeline.find((s) => s.tear)
    const tBeats = timeline.find((s) => s.beats > 0)
    if (tAnticipate && tTear && tAnticipate.t < tTear.t) pass(`anticipation beat at t=${tAnticipate.t}ms BEFORE tear at t=${tTear.t}ms`)
    else fail(`anticipation/tear order: anticipate=${tAnticipate && tAnticipate.t} tear=${tTear && tTear.t}`)
    if (tBeats) {
      const delays = [...new Set(tBeats.beatDelays)]
      const ms = tBeats.beatDelays.map((d) => Math.round(parseFloat(d) * 1000))
      const gaps = ms.slice(1).map((v, i) => v - ms[i])
      if (delays.length === tBeats.beatDelays.length && gaps.every((g) => g === gaps[0]) && gaps[0] >= 100) {
        pass(`flip stagger: ${tBeats.beats} cards, per-card beat delays ${ms.join(',')}ms (gap ${gaps[0]}ms)`)
      } else fail(`flip stagger wrong: delays ${tBeats.beatDelays.join(',')}`)
    } else fail('no per-card landing beats observed')
    if (restRects && restRects.length > 0) {
      const ws = [...new Set(restRects.map((r) => r.w))], hs = [...new Set(restRects.map((r) => r.h))]
      const scales = [...new Set(restRects.map((r) => r.scale))]
      const innerStuck = restRects.filter((r) => r.innerT && r.innerT !== 'none' && !/^matrix\(1, 0, 0, 1,/.test(r.innerT))
      if (ws.length === 1 && hs.length === 1 && scales.length === 1 && Math.abs(scales[0] - 1) < 0.005 && innerStuck.length === 0) {
        pass(`rest state: ${restRects.length} cards all ${ws[0]}x${hs[0]} scale ${scales[0]} inner settled (no stuck card)`)
      } else fail(`stuck cards at rest: w ${ws.join(',')} h ${hs.join(',')} scales ${scales.join(',')} innerStuck ${JSON.stringify(innerStuck.slice(0, 2))}`)
    } else fail('no rest geometry captured')
    const skipSamples = timeline.filter((s) => s.skip)
    if (skipSamples.length && skipSamples.every((s) => s.skip.inVp && s.skip.hitOk)) {
      const sk = skipSamples[0].skip
      pass(`SKIP in-fold + hittable the whole rip (${sk.w}x${sk.h} @ ${sk.x},${sk.y})`)
    } else fail(`SKIP reachability: ${JSON.stringify((skipSamples[0] || {}).skip)} inVp/hitOk failed in ${skipSamples.filter((s) => !s.skip.inVp || !s.skip.hitOk).length} samples`)
    const goldSamples = timeline.filter((s) => s.goldCards > 0)
    if (goldSamples.length) {
      const froze = timeline.some((s) => s.freeze)
      console.log(`   gold present this rip · freeze-frame class observed: ${froze}`)
      if (froze) sawGoldFreezeEvidence = true
      else fail('gold rip but .rip-freeze-hold never observed')
    }
  }
  if (!sawGoldFreezeEvidence) console.log('NOTE: no gold landed in these rips — freeze-frame verified structurally in source, not live')

  // reduced motion: cutscene must not mount at all
  console.log('\n-- reduced-motion --')
  const client = await page.createCDPSession()
  await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await new Promise((r) => setTimeout(r, 300))
  const pt = await page.evaluate(`(() => { const r = document.querySelector('.vend-cta').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
  await tap(page, pt.x, pt.y)
  const t0 = Date.now()
  let sawCut = false, collect = false
  while (Date.now() - t0 < 25000) {
    const s = await page.evaluate(SAMPLE)
    if (s.cut) sawCut = true
    if (!s.cut && s.collect) { collect = true; break }
    await new Promise((r) => setTimeout(r, 120))
  }
  if (collect && !sawCut) pass('reduced-motion: cutscene never mounted, settled panel direct')
  else if (collect && sawCut) fail('reduced-motion: cutscene mounted anyway')
  else fail('reduced-motion: never reached settled panel')
  await page.screenshot({ path: path.join(SHOTS, `cut-reduced-${W}x${H}.png`) })

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
  if (failed.length) fail('failed requests: ' + failed.join(' || '))
  else pass('0 failed requests')
} catch (e) {
  fail('EXCEPTION: ' + (e.stack || e.message))
} finally {
  await browser.close()
  console.log(fails === 0 ? `\nVERDICT cutscene ${W}x${H}: PASS` : `\nVERDICT cutscene ${W}x${H}: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
