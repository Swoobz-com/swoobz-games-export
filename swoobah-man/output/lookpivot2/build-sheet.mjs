// Contact sheet for batch 2 — the real Swoobz crew in the stone-temple register.
// Each cell answers ONE question; the caption states the question, not the mood.
// Usage: node output/lookpivot2/build-sheet.mjs
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))

const CELLS = [
  ['1', 'THE MONEY SHOT', '~8 corridors · map.jpg camera', '1-money-8corr.png'],
  ['2', 'TIGHTER', '~5 corridors · can you read a face?', '2-tight-5corr.png'],
  ['3', 'WIDER', '~12 corridors · where does "which one is me" break?', '3-wide-12corr.png'],
  ['4', 'COOL / DUSK', 'does cool ground buy back cyan?', '4-cool-dusk.png'],
  ['5', 'JADE vs GOLD', 'the coin-on-sand hue collision', '5-jade-vs-gold.png'],
  ['6', 'OVER-THE-SHOULDER', 'the chase camera in this register', '6-overshoulder.png'],
]

const dataUri = (f) => 'data:image/png;base64,' + readFileSync(join(HERE, f)).toString('base64')

const html = `<!doctype html><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{background:#0b0b0f;font-family:"Segoe UI",system-ui,sans-serif;padding:28px}
  h1{color:#f2f2f5;font-size:26px;letter-spacing:.14em;font-weight:600;margin-bottom:4px}
  .sub{color:#7b7b88;font-size:14px;margin-bottom:22px;letter-spacing:.03em}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
  .cell{background:#15151c;border-radius:10px;overflow:hidden;border:1px solid #24242e}
  .cell img{width:100%;display:block;aspect-ratio:3/4;object-fit:cover}
  .cap{padding:10px 12px 13px}
  .n{color:#f0b542;font-size:20px;font-weight:700;font-family:"Consolas",monospace}
  .t{color:#e8e8ee;font-size:14px;font-weight:600;letter-spacing:.05em;margin-top:2px}
  .g{color:#6d6d7a;font-size:12px;margin-top:3px}
</style>
<h1>SWOOBAH MAN — THE CREW, IN THE RUIN</h1>
<div class="sub">Real Swoobz cast (references attached) · stone-temple register · no purple, no cyan on warm ground. The rabbit is you.</div>
<div class="grid">
${CELLS.map(([n, t, g, f]) => `<div class="cell"><img src="${dataUri(f)}"><div class="cap"><div class="n">${n}</div><div class="t">${t}</div><div class="g">${g}</div></div></div>`).join('\n')}
</div>`

writeFileSync(join(HERE, '_sheet.html'), html)

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
await pg.setViewport({ width: 1800, height: 1200, deviceScaleFactor: 1 })
await pg.goto('file://' + join(HERE, '_sheet.html').replace(/\\/g, '/'))
await pg.evaluate(() => Promise.all(Array.from(document.images).map(i => i.decode())))
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1800, height: Math.ceil(h) + 40, deviceScaleFactor: 1 })
await pg.screenshot({ path: join(HERE, 'CONTACT-SHEET-2.png'), fullPage: true })
await br.close()
console.log('CONTACT-SHEET-2.png written, height', h)
