// _qa-bv11-f1f3-settled.mjs — F1/F3 settled panel: money-primary + eyebrow +
// NET hero, verified on a real WIN round and a real LOSS round (cutscene off,
// vend until both classes observed). Layout must be identical, only color.
import path from 'node:path'
import { launch, wirePage, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

ensureShots()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL · ' + s) }
const pass = (s) => console.log('PASS · ' + s)

const browser = await launch()
try {
  const page = await browser.newPage()
  const { errors } = wirePage(page)
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))

  const click = async (expr, label) => {
    const pt = await page.evaluate(`(() => {
      const el = ${expr}
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 }
    })()`)
    if (!pt) throw new Error('missing ' + label)
    await page.mouse.click(pt.cx, pt.cy)
  }
  const BTN = (t) => `[...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim().startsWith('${t}'))`

  // cutscene OFF for fast rounds
  const cutText = await page.evaluate(`document.querySelector('button[aria-label="Toggle pack-rip cutscene"]').textContent`)
  if (/ON/.test(cutText)) { await click(`document.querySelector('button[aria-label="Toggle pack-rip cutscene"]')`, 'cutscene'); }

  const readPanel = `(() => {
    const collect = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'COLLECT')
    if (!collect) return null
    const card = collect.parentElement
    const kids = [...card.children].filter((el) => el.tagName !== 'SPAN')
    const eyebrow = kids[0], payout = kids[1], net = kids[2], meta = kids[3]
    const g = (el) => {
      const cs = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return { text: (el.textContent || '').trim(), fs: cs.fontSize, fw: cs.fontWeight, color: cs.color, x: +r.x.toFixed(0), y: +(r.y - card.getBoundingClientRect().y).toFixed(0), h: +r.height.toFixed(0) }
    }
    const chips = [...card.querySelectorAll('.vend-chip')].map((c) => {
      const lines = (c.textContent || '').trim()
      const cs = getComputedStyle(c)
      const sub = c.querySelector('div')
      return { text: lines, mainColor: cs.color, subText: sub ? sub.textContent.trim() : null, subFs: sub ? getComputedStyle(sub).fontSize : null, fs: cs.fontSize }
    })
    return { eyebrow: g(eyebrow), payout: g(payout), net: g(net), meta: g(meta), chips }
  })()`

  let win = null, loss = null
  for (let round = 0; round < 14 && (!win || !loss); round++) {
    await click(`document.querySelector('.vend-cta')`, 'VEND')
    const t0 = Date.now()
    let panel = null
    while (!panel && Date.now() - t0 < 30000) {
      await new Promise((r) => setTimeout(r, 300))
      panel = await page.evaluate(readPanel)
    }
    if (!panel) { fail('round ' + round + ': no settled panel'); break }
    const netTxt = panel.net.text
    const isWin = netTxt.includes('+')
    console.log(`round ${round}: eyebrow="${panel.eyebrow.text}" payout="${panel.payout.text}" net="${netTxt}" netColor=${panel.net.color} chips=${panel.chips.length}`)
    if (isWin && !win) {
      win = panel
      await page.screenshot({ path: path.join(SHOTS, 'f1f3-settled-win.png') })
    } else if (!isWin && !loss) {
      loss = panel
      await page.screenshot({ path: path.join(SHOTS, 'f1f3-settled-loss.png') })
    }
    await click(BTN('COLLECT'), 'COLLECT')
    await new Promise((r) => setTimeout(r, 600))
  }
  if (!win || !loss) { fail(`could not observe both classes in 14 rounds (win=${!!win} loss=${!!loss})`) }
  else {
    // eyebrow correctness
    for (const [name, p] of [['win', win], ['loss', loss]]) {
      if (['GOLD VEND', 'PAID OUT', 'NO RETURN'].includes(p.eyebrow.text)) pass(`${name}: eyebrow "${p.eyebrow.text}" (class register)`)
      else fail(`${name}: eyebrow "${p.eyebrow.text}" not in the allowed set`)
      if (/^\d/.test(p.payout.text) && p.payout.fs === '40px') pass(`${name}: money-primary payout "${p.payout.text}" @ ${p.payout.fs}`)
      else fail(`${name}: payout "${p.payout.text}" fs=${p.payout.fs}`)
      if (/^NET [+−]/.test(p.net.text) && p.net.fs === '20px' && p.net.fw === '800') pass(`${name}: NET hero "${p.net.text}" ${p.net.fs}/${p.net.fw}`)
      else fail(`${name}: NET line "${p.net.text}" fs=${p.net.fs} fw=${p.net.fw}`)
      // chips: money primary, multiplier secondary (or EMPTY)
      const bad = p.chips.filter((c) => !(c.text.startsWith('EMPTY') || (c.subText && /x$/.test(c.subText))))
      if (p.chips.length > 0 && bad.length === 0) pass(`${name}: ${p.chips.length} chips money-first (sub line = multiplier)`)
      else fail(`${name}: chips wrong: ${JSON.stringify(bad.slice(0, 3))}`)
    }
    // identical layout: same y offsets + sizes for eyebrow/payout/net
    const same = ['eyebrow', 'payout', 'net'].every((k) => Math.abs(win[k].y - loss[k].y) <= 2 && win[k].fs === loss[k].fs && win[k].fw === loss[k].fw)
    if (same) pass('layout identical win vs loss (y offsets/font sizes/weights match)')
    else fail(`layout differs: win=${JSON.stringify(['eyebrow','payout','net'].map((k) => win[k].y))} loss=${JSON.stringify(['eyebrow','payout','net'].map((k) => loss[k].y))}`)
    // only class color differs on NET: win gold-ish, loss neutral
    console.log(`NET colors: win=${win.net.color} loss=${loss.net.color} · payout colors: win=${win.payout.color} loss=${loss.payout.color}`)
    if (win.net.color !== loss.net.color) pass('NET color class-keyed (differs win vs loss)')
    else fail('NET color identical win vs loss: ' + win.net.color)
  }

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
} catch (e) {
  fail('EXCEPTION: ' + (e.stack || e.message))
} finally {
  await browser.close()
  console.log(fails === 0 ? '\nVERDICT F1/F3: PASS' : `\nVERDICT F1/F3: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
