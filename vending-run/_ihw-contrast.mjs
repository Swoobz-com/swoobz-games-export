// MEASURED contrast on ELEMENT screenshots (never a viewport clip, never source
// CSS): for each text surface, the modal colour is taken as the background and
// the extreme-luminance cluster as the ink/LED, then WCAG ratio is computed on
// what Chrome actually painted.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-inkhw/contrast'
fs.mkdirSync(OUT, { recursive: true })
const lum = (r, g, b) => {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const ratio = (a, b) => { const [h, l] = a > b ? [a, b] : [b, a]; return (h + 0.05) / (l + 0.05) }
const analyse = (file) => {
  const P = PNG.sync.read(fs.readFileSync(file))
  const bins = new Map()
  const px = []
  for (let i = 0; i < P.data.length; i += 4) {
    const r = P.data[i], g = P.data[i + 1], b = P.data[i + 2]
    const k = `${r >> 3},${g >> 3},${b >> 3}`
    bins.set(k, (bins.get(k) || 0) + 1)
    px.push({ r, g, b, L: lum(r, g, b) })
  }
  const [mk] = [...bins.entries()].sort((a, b) => b[1] - a[1])[0]
  const [mr, mg, mb] = mk.split(',').map((n) => (Number(n) << 3) + 4)
  const bgL = lum(mr, mg, mb)
  px.sort((a, b) => a.L - b.L)
  // The ink cluster: the 2nd percentile of the DARK tail if the bg is light,
  // the 98th of the bright tail if the bg is dark. Extremes are AA fringes, so
  // the percentile (not the min/max) is what a reader actually resolves.
  const idx = bgL > 0.18 ? Math.floor(px.length * 0.02) : Math.floor(px.length * 0.98)
  const fg = px[idx]
  return { bg: `rgb(${mr},${mg},${mb})`, fg: `rgb(${fg.r},${fg.g},${fg.b})`, ratio: +ratio(bgL, fg.L).toFixed(2) }
}
const TARGETS = [
  ['desktop', 1440, 900, [
    ['card label PACK PRICE', '.vend-controls .vend-card:nth-of-type(5) .vend-label'],
    ['card label PACKS', '.vend-controls .vend-card:nth-of-type(6) .vend-label'],
    ['id AUTOMAT+sub', '.vend-card-id'],
    ['id BALANCE row', '.vend-id-balance'],
    ['id legal line', '.vend-id-legal'],
    ['machine caption', '.vend-machine-caption'],
    ['VEND cta', '.vend-cta'],
    ['CUTSCENE key', '.vend-controls > div > button'],
    ['price select (LED)', '.vend-controls .vend-card:nth-of-type(5) select'],
    ['minus key', '.vend-controls .vend-card:nth-of-type(5) button'],
    ['code panel label', '.vend-codepanel-label'],
    ['keypad key A', '.vend-key-row'],
  ]],
  ['portrait', 393, 852, [
    ['topstrip BALANCE label', '.vend-topstrip-ballabel'],
    ['topstrip BALANCE LED', '.vend-topstrip-balval'],
    ['stepper label', '.vend-stepper-label'],
    ['VEND cta', '.vend-cta'],
    ['portrait select (LED)', '.vend-portrait-row select'],
    ['portrait key', '.vend-portrait-row button'],
    ['money line', '.vend-money-line'],
    ['money legal', '.vend-money-legal'],
    ['CLEAR key', '.vend-key-clear'],
  ]],
]
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  for (const [name, w, h, list] of TARGETS) {
    const page = await browser.newPage()
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: name === 'portrait', hasTouch: name === 'portrait' })
    await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
    await new Promise((r) => setTimeout(r, 3600))
    console.log(`\n=== ${name} ${w}x${h} ===`)
    for (const [label, sel] of list) {
      const el = await page.$(sel)
      if (!el) { console.log(`  ${label.padEnd(24)} MISSING (${sel})`); continue }
      const f = `${OUT}/${name}-${label.replace(/[^a-z0-9]+/gi, '_')}.png`
      try { await el.screenshot({ path: f }) } catch (e) { console.log(`  ${label.padEnd(24)} shot failed: ${e.message}`); continue }
      const a = analyse(f)
      const ok = a.ratio >= 4.5 ? 'PASS' : a.ratio >= 3 ? 'AA-large only' : 'FAIL'
      console.log(`  ${label.padEnd(24)} ratio ${String(a.ratio).padStart(6)}:1  fg ${a.fg.padEnd(18)} bg ${a.bg.padEnd(18)} ${ok}`)
    }
    await page.close()
  }
} finally { await browser.close() }
