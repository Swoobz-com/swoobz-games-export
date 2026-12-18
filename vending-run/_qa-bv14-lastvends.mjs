// _qa-bv14-lastvends.mjs — F8: LAST VENDS card fully inside the 1280x800 fold
// with its own internal scroll. Runs two cutscene-off rounds to populate it.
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
  const click = async (expr) => {
    const pt = await page.evaluate(`(() => { const el = ${expr}; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
    if (!pt) throw new Error('missing: ' + expr)
    await page.mouse.click(pt.x, pt.y)
  }
  const cutText = await page.evaluate(`document.querySelector('button[aria-label="Toggle pack-rip cutscene"]').textContent`)
  if (/ON/.test(cutText)) await click(`document.querySelector('button[aria-label="Toggle pack-rip cutscene"]')`)
  for (let i = 0; i < 3; i++) {
    await click(`document.querySelector('.vend-cta')`)
    const t0 = Date.now()
    for (;;) {
      const done = await page.evaluate(`!![...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'COLLECT')`)
      if (done) break
      if (Date.now() - t0 > 30000) throw new Error('no settle')
      await new Promise((r) => setTimeout(r, 300))
    }
    await click(`[...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'COLLECT')`)
    await new Promise((r) => setTimeout(r, 600))
  }
  const m = await page.evaluate(`(() => {
    window.scrollTo(0, 0)
    const label = [...document.querySelectorAll('*')].find((el) => el.children.length === 0 && (el.textContent || '').trim() === 'LAST VENDS')
    if (!label) return { missing: true }
    const card = label.closest('.vend-card') || label.parentElement
    const r = card.getBoundingClientRect()
    const scroll = document.querySelector('.vend-history-scroll')
    const sc = scroll ? { maxH: getComputedStyle(scroll).maxHeight, overflowY: getComputedStyle(scroll).overflowY, scrollH: scroll.scrollHeight, clientH: scroll.clientHeight, rows: scroll.children.length } : null
    return { rect: { x: +r.x.toFixed(0), y: +r.y.toFixed(0), w: +r.width.toFixed(0), h: +r.height.toFixed(0), bottom: +r.bottom.toFixed(0) }, ih: innerHeight, sc, scrollY: window.scrollY }
  })()`)
  console.log('LAST VENDS:', JSON.stringify(m))
  if (m.missing) fail('LAST VENDS card not found after 3 settled rounds')
  else {
    if (m.rect.y >= 0 && m.rect.bottom <= m.ih) pass(`card fully in the 800px fold (y ${m.rect.y}..${m.rect.bottom})`)
    else fail(`card breaks the fold: y ${m.rect.y}..${m.rect.bottom} vs ih ${m.ih}`)
    if (m.sc && /auto|scroll/.test(m.sc.overflowY)) pass(`internal scroll: overflow-y ${m.sc.overflowY}, max-height ${m.sc.maxH}, ${m.sc.rows} rows (scrollH ${m.sc.scrollH} clientH ${m.sc.clientH})`)
    else fail('history scroll container wrong: ' + JSON.stringify(m.sc))
  }
  await page.screenshot({ path: path.join(SHOTS, 'lastvends-1280x800.png') })
  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
} catch (e) {
  fail('EXCEPTION: ' + (e.stack || e.message))
} finally {
  await browser.close()
  console.log(fails === 0 ? 'VERDICT lastvends: PASS' : `VERDICT lastvends: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
