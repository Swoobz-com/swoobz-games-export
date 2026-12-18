// _qa-bv13-fonts.mjs <w> <h> — F7 font census + rendered-pixel contrast.
// Census: every always-on visible label >= 12px, legal line exempt (>= 9.5px).
// Contrast: BALANCE top-strip label + stepper labels sampled off the REAL
// screenshot pixels (median background under the label box), >= 4.5:1,
// checked on all three tier rooms.
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { launch, wirePage, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

const W = Number(process.argv[2] ?? 390)
const H = Number(process.argv[3] ?? 844)
ensureShots()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL · ' + s) }
const pass = (s) => console.log('PASS · ' + s)

const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const contrast = (a, b) => { const l1 = lum(a), l2 = lum(b); const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]; return (hi + 0.05) / (lo + 0.05) }
const parseRgb = (s) => { const m = s.match(/([\d.]+), ([\d.]+), ([\d.]+)/); return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0] }

const browser = await launch()
try {
  const page = await browser.newPage()
  const { errors } = wirePage(page)
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))

  // ── font census ───────────────────────────────────────────────────────────
  const census = await page.evaluate(`(() => {
    const out = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT)
    let el
    while ((el = walker.nextNode())) {
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0)
      if (!hasText) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      if (r.bottom < 0 || r.top > innerHeight) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue
      // skip the SR-only clipped announcer
      if (r.width <= 1 && r.height <= 1) continue
      out.push({ text: el.textContent.trim().slice(0, 48), fs: parseFloat(cs.fontSize), cls: el.className && typeof el.className === 'string' ? el.className : el.tagName })
    }
    return out
  })()`)
  const legal = census.filter((c) => /^RTP 96\.50%/.test(c.text))
  const small = census.filter((c) => c.fs < 12 && !/^RTP 96\.50%/.test(c.text))
  console.log(`census: ${census.length} visible labels · min font ${Math.min(...census.map((c) => c.fs))}px`)
  if (small.length === 0) pass('no always-on label under 12px (legal line exempt)')
  else fail('labels under 12px: ' + JSON.stringify(small.slice(0, 6)))
  if (legal.length && legal.every((c) => c.fs >= 9.5)) pass(`legal line ${legal[0].fs}px (>= 9.5 exempt floor)`)
  else if (!legal.length) fail('legal line not found in viewport')
  else fail('legal line under 9.5px: ' + legal[0].fs)

  // ── rendered-pixel contrast on the three tier rooms ───────────────────────
  const TIERS = ['EASY', 'MEDIUM', 'HARD']
  for (const tier of TIERS) {
    const pt = await page.evaluate(`(() => {
      const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim().endsWith('${tier}'))
      const r = b.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })()`)
    await page.touchscreen.tap(pt.x, pt.y)
    await new Promise((r) => setTimeout(r, 1100))
    const targets = await page.evaluate(`(() => {
      const grab = (el, name) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return { name, x: r.x, y: r.y, w: r.width, h: r.height, color: cs.color, text: el.textContent.trim() }
      }
      const out = [grab(document.querySelector('.vend-topstrip-ballabel'), 'BALANCE label'), grab(document.querySelector('.vend-topstrip-balval'), 'BALANCE value')]
      document.querySelectorAll('.vend-stepper-label').forEach((el, i) => out.push(grab(el, 'stepper label ' + i)))
      return out.filter(Boolean)
    })()`)
    const shot = path.join(SHOTS, `fonts-${tier}-${W}x${H}.png`)
    await page.screenshot({ path: shot })
    const png = PNG.sync.read(fs.readFileSync(shot))
    const dpr = png.width / W
    for (const t of targets) {
      const tc = parseRgb(t.color)
      // WCAG measures glyph color against the BACKGROUND it sits on, not the
      // anti-aliased edge blend. Per pixel COLUMN of the label box, take the
      // MEDIAN pixel (columns are mostly background at these ratios) as the
      // local backplate, then require the WORST column >= 4.5:1 — this walks
      // any gradient under the text without letting AA edge pixels vote.
      const x0 = Math.max(0, Math.round(t.x * dpr)), x1 = Math.min(png.width, Math.round((t.x + t.w) * dpr))
      const y0 = Math.max(0, Math.round(t.y * dpr)), y1 = Math.min(png.height, Math.round((t.y + t.h) * dpr))
      const colCons = []
      for (let px = x0; px < x1; px++) {
        const lums = []
        for (let py = y0; py < y1; py++) {
          const i = (png.width * py + px) << 2
          const p = [png.data[i], png.data[i + 1], png.data[i + 2]]
          // drop pixels near the text color (glyph body + tight AA halo)
          if (Math.hypot(p[0] - tc[0], p[1] - tc[1], p[2] - tc[2]) <= 120) continue
          lums.push(p)
        }
        if (lums.length < 3) continue
        lums.sort((a, b) => lum(a) - lum(b))
        const bg = lums[Math.floor(lums.length / 2)]
        colCons.push(contrast(tc, bg))
      }
      if (!colCons.length) { fail(`${tier} ${t.name}: no background columns sampled`); continue }
      colCons.sort((a, b) => a - b)
      const worst = colCons[0]
      const med = colCons[Math.floor(colCons.length / 2)]
      const ok = worst >= 4.5
      ;(ok ? pass : fail)(`${tier} · ${t.name} "${t.text.slice(0, 18)}" color ${t.color}: worst-column ${worst.toFixed(2)}:1, median ${med.toFixed(2)}:1 (${colCons.length} cols)`)
    }
  }

  if (errors.length) fail('console errors: ' + errors.join(' || '))
  else pass('0 console errors')
} catch (e) {
  fail('EXCEPTION: ' + (e.stack || e.message))
} finally {
  await browser.close()
  console.log(fails === 0 ? `\nVERDICT fonts ${W}x${H}: PASS` : `\nVERDICT fonts ${W}x${H}: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
