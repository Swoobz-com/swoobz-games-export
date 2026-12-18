// _qa-bv9-f2-suspense.mjs <w> <h> — F2 balance-suspense verify (BLIND, 0831).
// Samples the RENDERED balance string every ~250ms from VEND until reveal
// completes. Asserts: balance shows pre-vend-minus-stake the whole time, the
// aria-live region never announces the total early, LAST VENDS never grows
// mid-rip. Three scenarios: natural tap-through, SKIP, cutscene OFF.
import path from 'node:path'
import { launch, wirePage, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

const W = Number(process.argv[2] ?? 390)
const H = Number(process.argv[3] ?? 844)
const MOBILE = W < 900
ensureShots()

let fails = 0
const fail = (s) => { fails++; console.log('FAIL · ' + s) }
const pass = (s) => console.log('PASS · ' + s)

const READ_STATE = `(() => {
  const balEl = document.querySelector('.vend-topstrip-balval') || document.querySelector('.vend-id-balance')
  const balText = balEl ? balEl.textContent : ''
  const m = balText.match(/([0-9][0-9,]*\\.[0-9]{2})/)
  const strip = document.querySelector('.vend-moneystrip')
  let tm = strip ? strip.textContent.match(/TOTAL\\s*([0-9,.]+)/) : null
  if (!tm) {
    // desktop: TOTAL lives in the controls card as a span pair
    const span = [...document.querySelectorAll('span')].find((s) => (s.textContent || '').trim() === 'TOTAL')
    if (span && span.nextElementSibling) tm = [null, span.nextElementSibling.textContent.trim()]
  }
  const aria = [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent || '').join(' | ')
  const hist = document.querySelector('.vend-history-scroll')
  const collectBtn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'COLLECT')
  const cut = document.querySelector('[aria-label="Reveal all cards"]')
  const skipBtn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('SKIP · SHOW RESULT'))
  const cta = document.querySelector('.vend-cta')
  const panel = collectBtn ? collectBtn.closest('div') : null
  return {
    bal: m ? m[1] : null,
    total: tm ? tm[1] : null,
    aria,
    histCount: hist ? hist.children.length : 0,
    collect: !!collectBtn,
    cut: !!cut,
    skip: !!skipBtn,
    ctaText: cta ? cta.textContent.trim() : '',
    ctaDisabled: cta ? cta.disabled : true,
    settledText: panel ? panel.parentElement.textContent : '',
  }
})()`

const cents = (s) => Math.round(parseFloat(String(s).replace(/,/g, '')) * 100)
const fmt = (c) => (c / 100).toFixed(2)

async function tapEl(page, sel, label) {
  const pt = await page.evaluate((s) => {
    let el
    if (s.startsWith('text=')) {
      const t = s.slice(5)
      el = [...document.querySelectorAll('button,[role="button"]')].find((b) => (b.textContent || '').trim().startsWith(t))
    } else el = document.querySelector(s)
    if (!el) return null
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const hit = document.elementFromPoint(cx, cy)
    const ok = !!hit && (el === hit || el.contains(hit) || hit.contains(el))
    return { cx, cy, ok, hit: hit ? (hit.getAttribute('aria-label') || hit.className || hit.tagName) : null }
  }, sel)
  if (!pt) throw new Error('tapEl missing: ' + (label || sel))
  if (!pt.ok) throw new Error('tapEl POINT EATEN at ' + (label || sel) + ' by ' + pt.hit)
  if (MOBILE) await page.touchscreen.tap(pt.cx, pt.cy)
  else { await page.mouse.click(pt.cx, pt.cy) }
}

async function runScenario(page, name, { mode }) {
  console.log(`\n-- scenario ${name} @ ${W}x${H} --`)
  const pre = await page.evaluate(READ_STATE)
  if (!pre.bal || !pre.total) { fail(`${name}: cannot read balance/total (bal=${pre.bal} total=${pre.total})`); return }
  const preC = cents(pre.bal)
  const stakeC = cents(pre.total)
  const suspense = fmt(preC - stakeC)
  console.log(`   pre-balance ${pre.bal} · stake ${pre.total} · expected suspense ${suspense} · hist ${pre.histCount}`)

  await tapEl(page, '.vend-cta', 'VEND')
  const t0 = Date.now()
  const samples = []
  let skipped = false
  let firstDoneTapAt = 0
  for (;;) {
    const s = await page.evaluate(READ_STATE)
    s.t = Date.now() - t0
    samples.push(s)
    if (s.collect) break
    if (mode === 'skip' && s.cut && s.skip && !skipped) {
      // let the anticipation render for a beat, then SKIP mid-choreography
      if (s.t > 2500) { await tapEl(page, 'text=SKIP · SHOW RESULT', 'SKIP'); skipped = true }
    }
    if (mode === 'natural' && s.cut && s.t > 14000 && Date.now() - firstDoneTapAt > 1200) {
      // choreography done by now — tap the stage to continue to the receipt
      firstDoneTapAt = Date.now()
      const pt = await page.evaluate(`(() => { const el = document.querySelector('[aria-label="Reveal all cards"]'); const r = el.getBoundingClientRect(); return { cx: r.left + r.width/2, cy: r.top + 40 } })()`)
      if (MOBILE) await page.touchscreen.tap(pt.cx, pt.cy)
      else await page.mouse.click(pt.cx, pt.cy)
    }
    if (s.t > 45000) { fail(`${name}: timeout waiting for settled panel`); break }
    await new Promise((r) => setTimeout(r, 250))
  }
  const shot = path.join(SHOTS, `f2-${name}-${W}x${H}.png`)
  await page.screenshot({ path: shot })
  console.log('   shot: ' + shot + ` · ${samples.length} samples over ${samples[samples.length - 1].t}ms`)

  // window under test: every sample BEFORE collect became true
  const preCollect = samples.filter((s) => !s.collect)
  const leak = preCollect.filter((s) => s.bal !== suspense)
  if (leak.length === 0) pass(`${name}: balance held at ${suspense} across ${preCollect.length} pre-reveal samples`)
  else fail(`${name}: BALANCE LEAK — samples ${leak.map((s) => `t=${s.t}ms bal=${s.bal}`).slice(0, 5).join(', ')} expected ${suspense}`)

  const ariaLeak = preCollect.filter((s) => /Total/i.test(s.aria) || /Tray served/i.test(s.aria))
  if (ariaLeak.length === 0) pass(`${name}: aria-live never announced the total pre-reveal`)
  else fail(`${name}: ARIA LEAK — t=${ariaLeak[0].t}ms "${ariaLeak[0].aria}"`)

  const histLeak = preCollect.filter((s) => s.histCount > pre.histCount)
  if (histLeak.length === 0) pass(`${name}: LAST VENDS held at ${pre.histCount} rows pre-reveal`)
  else fail(`${name}: HISTORY LEAK — t=${histLeak[0].t}ms rows=${histLeak[0].histCount} (pre ${pre.histCount})`)

  // settle math: final displayed balance = suspense + payout shown on the panel
  const final = samples[samples.length - 1]
  const finalC = cents(final.bal)
  const payoutC = finalC - (preC - stakeC)
  if (payoutC >= 0 && final.settledText.includes(fmt(payoutC))) {
    pass(`${name}: settle math — final ${final.bal} = suspense ${suspense} + payout ${fmt(payoutC)} (panel shows it)`)
  } else {
    fail(`${name}: settle math broken — final ${final.bal}, suspense ${suspense}, implied payout ${fmt(payoutC)} not on panel`)
  }
  const netWin = payoutC > stakeC
  console.log(`   outcome: payout ${fmt(payoutC)} vs stake ${pre.total} → ${netWin ? 'NET WIN' : 'NET LOSS'}`)

  await tapEl(page, 'text=COLLECT', 'COLLECT')
  await new Promise((r) => setTimeout(r, 700))
  return { netWin, payoutC }
}

const browser = await launch()
try {
  const page = await browser.newPage()
  const { errors, failed } = wirePage(page)
  await page.setViewport({ width: W, height: H, deviceScaleFactor: MOBILE ? 2 : 1, isMobile: MOBILE, hasTouch: MOBILE })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))

  const st = await page.evaluate(READ_STATE)
  console.log(`cutscene toggle state check via button text…`)
  const cutText = await page.evaluate(`(() => { const b = document.querySelector('button[aria-label="Toggle pack-rip cutscene"]'); return b ? b.textContent : null })()`)
  console.log(`CUTSCENE toggle reads: "${cutText}" · balance ${st.bal}`)
  if (!/ON/.test(cutText || '')) { await tapEl(page, 'button[aria-label="Toggle pack-rip cutscene"]', 'cutscene toggle'); console.log('   toggled cutscene ON') }

  await runScenario(page, 'natural', { mode: 'natural' })
  await runScenario(page, 'skip', { mode: 'skip' })

  // cutscene OFF
  await tapEl(page, 'button[aria-label="Toggle pack-rip cutscene"]', 'cutscene toggle')
  const off = await page.evaluate(`(() => { const b = document.querySelector('button[aria-label="Toggle pack-rip cutscene"]'); return b.textContent })()`)
  if (!/OFF/.test(off)) fail('could not toggle cutscene OFF: ' + off)
  else {
    console.log('\n-- scenario cutscene-off --')
    const pre = await page.evaluate(READ_STATE)
    const preC = cents(pre.bal), stakeC = cents(pre.total)
    const suspense = fmt(preC - stakeC)
    await tapEl(page, '.vend-cta', 'VEND')
    const t0 = Date.now()
    const samples = []
    for (;;) {
      const s = await page.evaluate(READ_STATE)
      s.t = Date.now() - t0
      samples.push(s)
      if (s.collect) break
      if (s.t > 30000) { fail('cutscene-off: timeout'); break }
      await new Promise((r) => setTimeout(r, 200))
    }
    // during VENDING (pre-settle) balance must still be suspense; at settle it may update
    const vendingSamples = samples.filter((s) => !s.collect)
    const leak = vendingSamples.filter((s) => s.bal !== suspense)
    if (leak.length === 0) pass(`cutscene-off: balance held at ${suspense} through the vend, updated at settle display`)
    else fail(`cutscene-off: balance moved mid-vend — t=${leak[0].t}ms bal=${leak[0].bal} expected ${suspense}`)
    const final = samples[samples.length - 1]
    const payoutC = cents(final.bal) - (preC - stakeC)
    if (payoutC >= 0 && final.settledText.includes(fmt(payoutC))) pass(`cutscene-off: settle math holds (payout ${fmt(payoutC)})`)
    else fail(`cutscene-off: settle math broken — final ${final.bal} implied payout ${fmt(payoutC)}`)
    const shot = path.join(SHOTS, `f2-off-${W}x${H}.png`)
    await page.screenshot({ path: shot })
    console.log('   shot: ' + shot)
    await tapEl(page, 'text=COLLECT', 'COLLECT')
  }

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
  if (failed.length) fail('failed requests: ' + failed.join(' || '))
  else pass('0 failed requests')
} catch (e) {
  fail('EXCEPTION: ' + (e.stack || e.message))
} finally {
  await browser.close()
  console.log(fails === 0 ? `\nVERDICT F2 ${W}x${H}: PASS` : `\nVERDICT F2 ${W}x${H}: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
