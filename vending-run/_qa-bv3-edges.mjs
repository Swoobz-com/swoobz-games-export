// _qa-bv3-edges.mjs — edge cases at 390x844: 20-pack cutscene containment,
// help modal open/fit/close, reduced-motion path, orientation flip.
import path from 'node:path'
import { launch, wirePage, tapControl, waitFor, URL, ensureShots, SHOTS, FIND_CONTROLS, measureControls } from './_qa-bv-lib.mjs'

ensureShots()
const browser = await launch()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL · ' + s) }
const pass = (s) => console.log('PASS · ' + s)

try {
  // ── A) 20 packs + cutscene at 390x844 ──
  {
    const page = await browser.newPage()
    const { errors } = wirePage(page)
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 1000))
    await page.select('select[aria-label="Packs this vend"]', '20')
    await new Promise((r) => setTimeout(r, 300))
    const st = await page.evaluate(`(() => { const f = ${FIND_CONTROLS}; return { packs: f.packsSelect.value, cut: (f.cutscene.textContent||'').trim(), vendDisabled: f.vend.disabled } })()`)
    if (st.packs !== '20') fail('packs select did not take 20: ' + st.packs)
    if (!st.cut.includes('ON')) { await tapControl(page, 'cutscene'); await new Promise((r) => setTimeout(r, 200)) }
    if (st.vendDisabled) fail('VEND disabled at 20 packs (balance?)')
    await tapControl(page, 'vend')
    const rip = await waitFor(page, `
      const el = document.querySelector('[aria-label="Reveal all cards"]')
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, ih: innerHeight }
    `, '20-pack rip appears', 90000)
    // fast-forward to full spread, then measure card containment
    await page.touchscreen.tap(rip.x + rip.w / 2, rip.y + rip.h / 2)
    await waitFor(page, `return [...document.querySelectorAll('div')].some((d) => (d.textContent || '') === 'TAP TO CONTINUE') || null`, 'TAP TO CONTINUE (20p)', 20000)
    const geom = await page.evaluate(() => {
      const root = document.querySelector('[aria-label="Reveal all cards"]')
      const rr = root.getBoundingClientRect()
      // union of every descendant box that looks like a card (h between 60 and 300, w < half root)
      let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity, n = 0
      for (const el of root.querySelectorAll('div')) {
        const r = el.getBoundingClientRect()
        if (r.height < 60 || r.height > 300 || r.width > rr.width / 2 || r.width < 30) continue
        if (r.height / r.width < 1.2 || r.height / r.width > 1.6) continue
        top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom)
        left = Math.min(left, r.left); right = Math.max(right, r.right)
        n++
      }
      return { n, top, bottom, left, right, rootTop: rr.top, rootBottom: rr.bottom, rootLeft: rr.left, rootRight: rr.right, ih: innerHeight }
    })
    console.log('20-pack grid union:', JSON.stringify(geom))
    if (geom.n >= 20 && geom.top >= geom.rootTop - 1 && geom.bottom <= geom.rootBottom + 1 && geom.left >= geom.rootLeft - 1 && geom.right <= geom.rootRight + 1)
      pass(`20-pack rip grid (${geom.n} card boxes) stays inside the stage box`)
    else fail(`20-pack grid escapes stage: ${JSON.stringify(geom)}`)
    await page.screenshot({ path: path.join(SHOTS, 'edge-20pack-rip-390x844.png') })
    await page.touchscreen.tap(rip.x + rip.w / 2, rip.y + rip.h / 2)
    const col = await waitFor(page, `
      const el = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'COLLECT')
      if (!el) return null
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      const ok = !!hit && (el === hit || el.contains(hit) || hit.contains(el))
      return { w: r.width, h: r.height, y: r.y, ih: innerHeight, ok }
    `, 'COLLECT (20p)', 20000)
    if (Math.min(col.w, col.h) >= 44 && col.y >= 0 && col.y + col.h <= col.ih && col.ok)
      pass(`COLLECT reachable at 20 packs (${col.w.toFixed(0)}x${col.h.toFixed(0)})`)
    else fail('COLLECT at 20 packs: ' + JSON.stringify(col))
    await page.screenshot({ path: path.join(SHOTS, 'edge-20pack-settled-390x844.png') })
    if (errors.length) fail('20-pack console errors: ' + errors.join(' || '))
    else pass('20-pack: 0 console errors')
    await page.close()
  }

  // ── B) help modal ──
  {
    const page = await browser.newPage()
    const { errors } = wirePage(page)
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 800))
    await tapControl(page, 'help')
    await new Promise((r) => setTimeout(r, 500))
    const modal = await page.evaluate(() => {
      const close = document.querySelector('button[aria-label="Close"]')
      if (!close) return null
      let card = close
      while (card && !card.className.includes('vend-card')) card = card.parentElement
      const r = (card || close).getBoundingClientRect()
      const cr = close.getBoundingClientRect()
      const hit = document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height / 2)
      const ok = !!hit && (close === hit || close.contains(hit) || hit.contains(close))
      return { x: r.x, y: r.y, w: r.width, h: r.height, ih: innerHeight, iw: innerWidth, closeW: cr.width, closeH: cr.height, ok, cx: cr.left + cr.width / 2, cy: cr.top + cr.height / 2 }
    })
    if (!modal) fail('help modal did not open on touch')
    else {
      if (modal.y >= 0 && modal.y + modal.h <= modal.ih + 0.5 && modal.x >= 0 && modal.x + modal.w <= modal.iw + 0.5) pass(`help modal fits viewport (${modal.w.toFixed(0)}x${modal.h.toFixed(0)})`)
      else fail('help modal overflows: ' + JSON.stringify(modal))
      await page.screenshot({ path: path.join(SHOTS, 'edge-help-390x844.png') })
      if (!modal.ok) fail('help Close POINT EATEN')
      await page.touchscreen.tap(modal.cx, modal.cy)
      await new Promise((r) => setTimeout(r, 400))
      const gone = await page.evaluate(() => !document.querySelector('button[aria-label="Close"]'))
      if (gone) pass('help modal closes on touch')
      else fail('help modal did not close')
    }
    if (errors.length) fail('help console errors: ' + errors.join(' || '))
    await page.close()
  }

  // ── C) reduced motion: vend settles without cutscene ──
  {
    const page = await browser.newPage()
    const { errors } = wirePage(page)
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 1000))
    const cut = await page.evaluate(`(() => { const f = ${FIND_CONTROLS}; return (f.cutscene.textContent||'').trim() })()`)
    if (!cut.includes('ON')) { await tapControl(page, 'cutscene'); await new Promise((r) => setTimeout(r, 200)) }
    await tapControl(page, 'vend')
    const res = await waitFor(page, `
      const rip = document.querySelector('[aria-label="Reveal all cards"]')
      const col = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'COLLECT')
      if (rip) return { rip: true }
      if (col) { const r = col.getBoundingClientRect(); return { rip: false, w: r.width, h: r.height, y: r.y, ih: innerHeight } }
      return null
    `, 'reduced-motion settle', 90000)
    if (res.rip) fail('reduced-motion: rip cutscene still rendered')
    else if (Math.min(res.w, res.h) >= 44 && res.y >= 0 && res.y + res.h <= res.ih) pass('reduced-motion: settled directly, COLLECT in viewport')
    else fail('reduced-motion COLLECT rect: ' + JSON.stringify(res))
    await page.screenshot({ path: path.join(SHOTS, 'edge-reduced-390x844.png') })
    const doc = await page.evaluate(() => ({ docH: document.documentElement.scrollHeight, ih: innerHeight }))
    if (doc.docH === doc.ih) pass('reduced-motion: still no scroll')
    else fail(`reduced-motion scroll: docH ${doc.docH} vs ${doc.ih}`)
    if (errors.length) fail('reduced console errors: ' + errors.join(' || '))
    await page.close()
  }

  // ── D) orientation flip portrait -> landscape -> portrait ──
  {
    const page = await browser.newPage()
    const { errors } = wirePage(page)
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 800))
    const p0 = await page.evaluate(() => ({ strip: !!document.querySelector('.vend-topstrip'), slots: document.querySelectorAll('.vend-slot-cell').length }))
    if (!p0.strip) fail('portrait pre-flip: topstrip missing')
    await page.setViewport({ width: 915, height: 412, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await new Promise((r) => setTimeout(r, 900))
    const land = await page.evaluate(() => ({
      strip: !!document.querySelector('.vend-topstrip'),
      slots: document.querySelectorAll('.vend-slot-cell').length,
      cta: (() => { const v = document.querySelector('.vend-cta'); if (!v) return null; const r = v.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } })(),
      docH: document.documentElement.scrollHeight, ih: innerHeight,
    }))
    if (!land.strip && land.slots === 0 && land.cta) pass(`landscape after flip: two-column, no topstrip, no slot-pick, VEND ${land.cta.w}x${land.cta.h}`)
    else fail('landscape after flip wrong: ' + JSON.stringify(land))
    await page.screenshot({ path: path.join(SHOTS, 'edge-flip-landscape-915x412.png') })
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await new Promise((r) => setTimeout(r, 900))
    const p1 = await page.evaluate(() => ({
      strip: !!document.querySelector('.vend-topstrip'),
      slots: document.querySelectorAll('.vend-slot-cell').length,
      docH: document.documentElement.scrollHeight, ih: innerHeight, docW: document.documentElement.scrollWidth, iw: innerWidth,
    }))
    if (p1.strip && p1.docH === p1.ih && p1.docW <= p1.iw) pass('back to portrait: topstrip back, no scroll')
    else fail('portrait after flip-back wrong: ' + JSON.stringify(p1))
    await page.screenshot({ path: path.join(SHOTS, 'edge-flip-back-412x915.png') })
    // still functional: tap MEDIUM chip
    await tapControl(page, 'medium')
    await new Promise((r) => setTimeout(r, 900))
    const med = await page.evaluate(`(() => { const f = ${FIND_CONTROLS}; return f.medium.getAttribute('aria-pressed') })()`)
    if (med === 'true') pass('post-flip interaction alive (MEDIUM tap works)')
    else fail('post-flip MEDIUM tap dead')
    if (errors.length) fail('flip console errors: ' + errors.join(' || '))
    else pass('flip: 0 console errors')
    await page.close()
  }
} catch (e) {
  fail('EXCEPTION: ' + e.message)
} finally {
  await browser.close()
  console.log(fails === 0 ? 'VERDICT edges: PASS' : `VERDICT edges: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
