// _qa-bv3b-ripgeom.mjs — 20-pack rip geometry dump at 390x844 (debug + verdict).
import path from 'node:path'
import { launch, wirePage, tapControl, waitFor, URL, ensureShots, SHOTS, FIND_CONTROLS } from './_qa-bv-lib.mjs'

ensureShots()
const browser = await launch()
try {
  const page = await browser.newPage()
  const { errors } = wirePage(page)
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1000))
  await page.select('select[aria-label="Packs this vend"]', '20')
  await new Promise((r) => setTimeout(r, 300))
  const cut = await page.evaluate(`(() => { const f = ${FIND_CONTROLS}; return (f.cutscene.textContent||'').trim() })()`)
  if (!cut.includes('ON')) { await tapControl(page, 'cutscene'); await new Promise((r) => setTimeout(r, 200)) }
  await tapControl(page, 'vend')
  const rip = await waitFor(page, `
    const el = document.querySelector('[aria-label="Reveal all cards"]')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  `, 'rip', 90000)
  await page.touchscreen.tap(rip.x + rip.w / 2, rip.y + rip.h / 2)
  await waitFor(page, `return [...document.querySelectorAll('div')].some((d) => (d.textContent || '') === 'TAP TO CONTINUE') || null`, 'TTC', 20000)
  await new Promise((r) => setTimeout(r, 2500)) // let every transition finish
  await page.screenshot({ path: path.join(SHOTS, 'edge-20pack-rip-settled-390x844.png') })
  const dump = await page.evaluate(() => {
    const root = document.querySelector('[aria-label="Reveal all cards"]')
    const rr = root.getBoundingClientRect()
    const rows = []
    for (const el of root.querySelectorAll('*')) {
      const r = el.getBoundingClientRect()
      if (r.width < 20 || r.height < 20) continue
      rows.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), w: +r.width.toFixed(1), h: +r.height.toFixed(1), x: +r.x.toFixed(1), y: +r.y.toFixed(1), op: getComputedStyle(el).opacity })
    }
    // union of card-shaped boxes (settled): 40<=w<=90, 60<=h<=110
    let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity, n = 0
    for (const r of rows) {
      if (r.tag !== 'DIV' || r.w < 40 || r.w > 90 || r.h < 60 || r.h > 110) continue
      top = Math.min(top, r.y); bottom = Math.max(bottom, r.y + r.h)
      left = Math.min(left, r.x); right = Math.max(right, r.x + r.w); n++
    }
    return { root: { x: rr.x, y: rr.y, w: rr.width, h: rr.height, ih: innerHeight }, union: { n, top, bottom, left, right }, count: rows.length, rows: rows.slice(0, 80) }
  })
  console.log('ROOT', JSON.stringify(dump.root))
  console.log('UNION', JSON.stringify(dump.union))
  const u = dump.union, rt = dump.root
  const inside = u.n >= 20 && u.top >= rt.y - 1 && u.bottom <= rt.y + rt.h + 1 && u.left >= rt.x - 1 && u.right <= rt.x + rt.w + 1
  console.log(inside ? 'PASS · 20-pack card grid inside stage box' : 'FAIL · card grid escapes stage box')
  for (const r of dump.rows) console.log(`${r.tag} ${r.cls} :: ${r.w}x${r.h} @ (${r.x},${r.y}) op=${r.op}`)
  if (errors.length) console.log('ERRORS:', errors.join(' || '))
} finally {
  await browser.close()
}
