// Builds the numbered contact sheet for the look-pivot batch.
// One picture, twelve numbered cells — Tim answers by row, not by prose.
// Usage: node output/lookpivot/build-sheet.mjs
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))

const CELLS = [
  ['01', 'OVER-THE-SHOULDER', 'A · inside the maze', '01-overshoulder.png'],
  ['02', 'IN-CORRIDOR, LOW', 'A · inside the maze', '02-incorridor.png'],
  ['03', 'FIRST-PERSON', 'A · inside the maze', '03-firstperson.png'],
  ['04', 'HEAD-ON CHASE', 'A · inside the maze', '04-headon.png'],
  ['05', 'PLAY-MAT ON A TABLE', 'B · board as object', '05-playmat.png'],
  ['06', 'PLAYSET IN ITS BOX', 'B · board as object', '06-playsetbox.png'],
  ['07', 'TERRARIUM', 'B · board as object', '07-terrarium.png'],
  ['08', 'PINBALL PLAYFIELD', 'B · board as object', '08-pinball.png'],
  ['09', 'ISOMETRIC DIORAMA', 'C · mid-distance', '09-isometric.png'],
  ['10', 'DRONE FOLLOW', 'C · mid-distance', '10-dronefollow.png'],
  ['11', 'CROSS-SECTION', 'C · mid-distance', '11-crosssection.png'],
  ['12', 'RAISED RELIEF', 'C · mid-distance', '12-relief.png'],
]

const dataUri = (f) => 'data:image/png;base64,' + readFileSync(join(HERE, f)).toString('base64')

const html = `<!doctype html><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{background:#0b0b0f;font-family:"Segoe UI",system-ui,sans-serif;padding:28px}
  h1{color:#f2f2f5;font-size:26px;letter-spacing:.14em;font-weight:600;margin-bottom:4px}
  .sub{color:#7b7b88;font-size:14px;margin-bottom:22px;letter-spacing:.03em}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
  .cell{background:#15151c;border-radius:10px;overflow:hidden;border:1px solid #24242e}
  .cell img{width:100%;display:block;aspect-ratio:3/4;object-fit:cover}
  .cap{padding:9px 11px 11px}
  .n{color:#f0b542;font-size:19px;font-weight:700;font-family:"Consolas",monospace;letter-spacing:.04em}
  .t{color:#e8e8ee;font-size:13px;font-weight:600;letter-spacing:.05em;margin-top:2px}
  .g{color:#6d6d7a;font-size:11px;letter-spacing:.05em;margin-top:2px}
</style>
<h1>SWOOBAH MAN — TWELVE WAYS TO SHOW THE BOARD</h1>
<div class="sub">One variable: the camera. Style, world, cast and negatives are verbatim identical in all twelve. Pick a number.</div>
<div class="grid">
${CELLS.map(([n, t, g, f]) => `<div class="cell"><img src="${dataUri(f)}"><div class="cap"><div class="n">${n}</div><div class="t">${t}</div><div class="g">${g}</div></div></div>`).join('\n')}
</div>`

writeFileSync(join(HERE, '_sheet.html'), html)

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
await pg.setViewport({ width: 2000, height: 1400, deviceScaleFactor: 1 })
await pg.goto('file://' + join(HERE, '_sheet.html').replace(/\\/g, '/'))
await pg.evaluate(() => Promise.all(Array.from(document.images).map(i => i.decode())))
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 2000, height: Math.ceil(h) + 40, deviceScaleFactor: 1 })
await pg.screenshot({ path: join(HERE, 'CONTACT-SHEET.png'), fullPage: true })
await br.close()
console.log('CONTACT-SHEET.png written, page height', h)
