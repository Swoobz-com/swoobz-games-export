/* POV LAB 2 — camera 2 (OBLIQUE) tuned to Tim's brief.
 *
 * "a bit more on top, maybe a little bit tilted" is exactly two knobs:
 *   TILT  — vertical squash of the floor plane. 1.00 = dead overhead (pure Pac-Man),
 *           lower = the ground tips away from you.
 *   WALL  — extrusion height in tiles. Lower = more of the floor plan visible,
 *           and less of a character can ever be hidden behind stone.
 * Everything else is held constant, so the cell he picks names both numbers.
 *
 * Also measures real frame cost per variant, because "super smooth" is a number.
 * Usage: node output/povlab/povlab2.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const GAME = join(HERE, '..', '..')
const CREW = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman'

const mazeSrc = readFileSync(join(GAME, 'js', 'maze.js'), 'utf8')
const blk = mazeSrc.slice(mazeSrc.indexOf('var LAYOUT = ['))
const LAYOUT = [...blk.slice(0, blk.indexOf('];')).matchAll(/'([^']*)'/g)].map(m => m[1])
if (LAYOUT.length !== 50 || LAYOUT.some(r => r.length !== 25)) throw new Error('maze parse drifted')

const jpg = (f) => 'data:image/jpeg;base64,' + readFileSync(join(CREW, f)).toString('base64')
const CAST = {
  rabbit: jpg('photo_2026-05-11_21-02-46 (2).jpg'),
  fox: jpg('photo_2026-05-11_21-02-45 (2).jpg'),
  panda: jpg('photo_2026-05-11_21-15-27.jpg'),
}

const PANEL_W = 380, PANEL_H = 506
const TILTS = [1.00, 0.86, 0.72]      // 1.00 = dead overhead
const WALLS = [0.25, 0.45, 0.65]      // extrusion, in tiles

const page = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:26px;color:#F0F0F0}
 h1{font-size:24px;letter-spacing:.12em;font-weight:600}
 .s{color:#858585;font-size:13px;margin:5px 0 6px}
 .s2{color:#98A1B3;font-size:12px;margin-bottom:20px}
 .grid{display:grid;grid-template-columns:repeat(3,${PANEL_W}px);gap:18px}
 .c{background:#161A23;border:1px solid #FFFFFF14;border-radius:10px;overflow:hidden}
 .c.pick{border-color:#FFC83D}
 canvas{display:block;width:${PANEL_W}px;height:${PANEL_H}px}
 .cap{padding:9px 12px 12px}
 .n{color:#FFC83D;font-family:Consolas,monospace;font-size:15px;font-weight:700}
 .g{color:#98A1B3;font-family:Consolas,monospace;font-size:11.5px;margin-top:4px;line-height:1.6}
 .ok{color:#A3E635}.bad{color:#FF4135}
</style>
<h1>CAMERA 2 — TILT x WALL HEIGHT</h1>
<div class="s">Oblique/cabinet, real Canvas2D, real js/maze.js, real crew. TILT 1.00 = dead overhead. Down the page = more tilted. Across = taller walls.</div>
<div class="s2">ms/frame is headless desktop Chrome and is NOT a phone number — read it as a relative ranking between cells, not an absolute.</div>
<div class="grid" id="g"></div>
<script>
const LAYOUT = ${JSON.stringify(LAYOUT)}
const CAST = ${JSON.stringify(CAST)}
const PANEL_W = ${PANEL_W}, PANEL_H = ${PANEL_H}
const TILTS = ${JSON.stringify(TILTS)}, WALLS = ${JSON.stringify(WALLS)}
const W = 25, H = 50
const isWall = (c,r) => (c<0||c>=W||r<0||r>=H) ? true : LAYOUT[r][c] === '#'
const isDot  = (c,r) => (c>=0&&c<W&&r>=0&&r<H) && (LAYOUT[r][c]==='.'||LAYOUT[r][c]==='o')

const PAL = { page:'#0d0f15', floor:'#1b1510', floorLit:'#241c14',
  crown:'#d9c096', crownLit:'#efdcb8', side:'#9c7f56', sideDark:'#5f4c33', edge:'#2e2418',
  jade:'#7fd39a', jadeDark:'#2f6b4c', gold:'#e8b451' }

/* WHERE THE CAST STANDS — and the assertion that keeps it honest.
 * The first cut of this lab hardcoded (12,9) and (9,6); both are '#'. The rabbit
 * and the fox were drawn INSIDE STONE and nine panels shipped that way, which is
 * the same defect class as the cornering stick: a position assumed legal instead
 * of asserted legal. A tile is never trusted again. */
const CASTPOS = [['rabbit',12,8], ['fox',10,4], ['panda',16,13]]
for (const [who,c,r] of CASTPOS) {
  if (isWall(c,r)) throw new Error('cast placed in a wall: ' + who + ' at (' + c + ',' + r + ') = "' + LAYOUT[r][c] + '"')
}

function keyed(img) {
  const k = document.createElement('canvas'); k.width = img.width; k.height = img.height
  const x = k.getContext('2d'); x.drawImage(img,0,0)
  const d = x.getImageData(0,0,k.width,k.height), p = d.data, w = k.width, h = k.height
  const isBg = (i) => (p[i+2]-p[i] > 18) && (p[i+2] > 70)
  const seen = new Uint8Array(w*h), st = []
  for (let c=0;c<w;c++){ st.push(c); st.push((h-1)*w+c) }
  for (let r=0;r<h;r++){ st.push(r*w); st.push(r*w+w-1) }
  while (st.length) { const q = st.pop(); if (seen[q]) continue; seen[q]=1
    const i=q*4; if (!isBg(i)) continue
    p[i+3]=0; const c=q%w, r=(q-c)/w
    if(c>0)st.push(q-1); if(c<w-1)st.push(q+1); if(r>0)st.push(q-w); if(r<h-1)st.push(q+w) }
  x.putImageData(d,0,0)
  let x0=w,y0=h,x1=0,y1=0
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){ if(p[(r*w+c)*4+3]>8){ if(c<x0)x0=c; if(c>x1)x1=c; if(r<y0)y0=r; if(r>y1)y1=r } }
  const t=document.createElement('canvas'); t.width=x1-x0+1; t.height=y1-y0+1
  t.getContext('2d').drawImage(k,x0,y0,t.width,t.height,0,0,t.width,t.height)
  return t
}
function billboard(g, spr, sx, sy, hpx) {
  const w = hpx*(spr.width/spr.height)
  g.save(); g.globalAlpha=.32; g.fillStyle='#000'
  g.beginPath(); g.ellipse(sx,sy,w*.34,w*.13,0,0,6.284); g.fill(); g.globalAlpha=1
  g.drawImage(spr, sx-w/2, sy-hpx, w, hpx); g.restore()
}
function jadeCoin(g,x,y,r,sq) {
  g.fillStyle=PAL.gold; g.beginPath(); g.ellipse(x,y,r,r*.62*sq+r*.28,0,0,6.284); g.fill()
  g.fillStyle=PAL.jade; g.beginPath(); g.ellipse(x,y,r*.72,(r*.62*sq+r*.28)*.72,0,0,6.284); g.fill()
}

/* the whole renderer under test — one function, two knobs */
function draw(g, S, tilt, wallT) {
  const VC = 13, C0 = 6
  const T  = PANEL_W / VC          // tile width, constant (no perspective division)
  const TH = T * tilt              // tile height on screen
  const HG = T * wallT             // extrusion
  const VR = Math.ceil((PANEL_H - HG) / TH) + 1
  const R0 = 2
  const px = (c) => (c - C0) * T
  const py = (r) => (r - R0) * TH + HG
  g.fillStyle = PAL.floor; g.fillRect(0,0,PANEL_W,PANEL_H)
  for (let r = R0; r < R0 + VR; r++) {
    for (let c = C0; c < C0 + VC; c++) {                       // floor first
      if (isWall(c,r)) continue
      g.fillStyle = ((c+r)&1) ? PAL.floor : PAL.floorLit
      g.fillRect(px(c), py(r), T, TH)
    }
    for (let c = C0; c < C0 + VC; c++) {                       // then this row's stone
      if (!isWall(c,r)) continue
      const x = px(c), yB = py(r) + TH
      if (!isWall(c, r+1)) {                                   // exposed south face
        g.fillStyle = PAL.side;     g.fillRect(x, yB - HG, T, HG)
        g.fillStyle = PAL.sideDark; g.fillRect(x, yB - HG*0.30, T, HG*0.30)
      }
      g.fillStyle = PAL.crown;    g.fillRect(x, py(r) - HG, T, TH)
      g.fillStyle = PAL.crownLit; g.fillRect(x, py(r) - HG, T, Math.max(1, TH*0.09))
      g.fillStyle = PAL.edge;     g.fillRect(x, py(r) - HG, 1, TH)
    }
    for (let c = C0; c < C0 + VC; c++)                          // coins
      if (isDot(c,r)) jadeCoin(g, px(c)+T/2, py(r)+TH*0.60, T*0.17, tilt)
    const CH = T * 1.55                                         // cast, sorted by row
    for (const [who, cc, rr] of CASTPOS)
      if (rr === r) billboard(g, S[who], px(cc)+T/2, py(r)+TH*0.92, who==='rabbit' ? CH : CH*0.94)
  }
  return { VC, VR }
}

async function load(src){ const i=new Image(); i.src=src; await i.decode(); return i }
;(async () => {
  const S = {}; for (const k of Object.keys(CAST)) S[k] = keyed(await load(CAST[k]))
  const host = document.getElementById('g')
  const report = []
  TILTS.forEach((tilt, ti) => WALLS.forEach((wallT, wi) => {
    const d = document.createElement('div')
    d.className = 'c' + (ti===1 && wi===0 ? ' pick' : '')
    d.innerHTML = '<canvas width="'+PANEL_W+'" height="'+PANEL_H+'"></canvas><div class="cap"></div>'
    host.appendChild(d)
    const cv = d.querySelector('canvas'), g = cv.getContext('2d')
    const info = draw(g, S, tilt, wallT)
    // frame cost: redraw the whole panel 60x, take the mean
    const t0 = performance.now()
    for (let i=0;i<60;i++) draw(g, S, tilt, wallT)
    const ms = (performance.now()-t0)/60
    // how much of a character one row behind stone is hidden
    const hide = Math.min(100, Math.round(100 * (wallT*1) / 1.55))
    report.push({tilt, wallT, ms:+ms.toFixed(2), rows:info.VR, hide})
    d.querySelector('.cap').innerHTML =
      '<div class="n">TILT '+tilt.toFixed(2)+'  ·  WALL '+wallT.toFixed(2)+'</div>' +
      '<div class="g">'+info.VC+' x '+info.VR+' tiles visible<br>' +
      '<span class="'+(ms<6?'ok':'bad')+'">'+ms.toFixed(2)+' ms/frame</span> · a character one row behind stone loses ~'+hide+'%</div>'
  }))
  window.__report = report
  window.__done = true
})()
</script>`

writeFileSync(join(HERE, '_lab2.html'), page)
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 1300, height: 1200, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_lab2.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 90000 })
const rep = await pg.evaluate(() => window.__report)
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1300, height: Math.ceil(h) + 30, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'POV-LAB-2.png'), fullPage: true })
await br.close()
console.log('POV-LAB-2.png written')
console.table(rep)
