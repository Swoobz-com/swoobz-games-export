// THE TEST I SHOULD HAVE RUN BEFORE RECOMMENDING ANYTHING.
// A concept render is judged at 1728px. The game paints a ~380 CSS px panel on a phone
// and ~750 on desktop. Show the six at the sizes a PLAYER actually gets.
// Usage: node output/lookpivot2/_realsize.mjs
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const F = ['1-money-8corr.png', '2-tight-5corr.png', '3-wide-12corr.png', '4-cool-dusk.png', '5-jade-vs-gold.png', '6-overshoulder.png']
const N = ['1 money', '2 tight', '3 wide', '4 cool', '5 jade', '6 o-t-s']
const uri = (f) => 'data:image/png;base64,' + readFileSync(join(HERE, f)).toString('base64')

// measured earlier: shipped board panel is ~750 CSS px on a 1236px desktop page,
// ~380 CSS px inside a 412px phone viewport.
const PHONE = 380, DESK = 750

const html = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0b0b0f;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#e8e8ee}
 h1{font-size:22px;letter-spacing:.1em;margin-bottom:4px}
 .s{color:#7b7b88;font-size:13px;margin-bottom:20px}
 h2{font-size:15px;color:#f0b542;font-family:Consolas,monospace;margin:20px 0 10px}
 .row{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}
 .c{background:#15151c;border:1px solid #24242e;border-radius:8px;padding:8px}
 .lab{font-family:Consolas,monospace;font-size:11px;color:#8a8a98;margin-top:6px}
 img{display:block;border-radius:4px}
</style>
<h1>WHAT THE PLAYER ACTUALLY SEES</h1>
<div class="s">The concepts were judged at 1728px wide. The game's board panel is ~${DESK} CSS px on desktop and ~${PHONE} CSS px on a phone.</div>
<h2>DESKTOP PANEL — ${DESK}px wide</h2>
<div class="row">${F.map((f, i) => `<div class="c"><img src="${uri(f)}" style="width:${DESK / 2}px"><div class="lab">${N[i]} @ half-desktop</div></div>`).join('')}</div>
<h2>PHONE PANEL — ${PHONE}px wide (this is the real one)</h2>
<div class="row">${F.map((f, i) => `<div class="c"><img src="${uri(f)}" style="width:${PHONE}px"><div class="lab">${N[i]} @ phone</div></div>`).join('')}</div>`

writeFileSync(join(HERE, '_realsize.html'), html)
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
await pg.setViewport({ width: 2400, height: 1200, deviceScaleFactor: 1 })
await pg.goto('file://' + join(HERE, '_realsize.html').replace(/\\/g, '/'))
await pg.evaluate(() => Promise.all(Array.from(document.images).map(i => i.decode())))
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 2400, height: Math.ceil(h) + 40, deviceScaleFactor: 1 })
await pg.screenshot({ path: join(HERE, 'REAL-SIZE.png'), fullPage: true })
await br.close()
console.log('REAL-SIZE.png written, height', h)
