/* WALK LAB — six cute walk cycles for a STATIC plush sprite.
 *
 * The crew renders are single stills. You do not need drawn frames to get a walk:
 * a chibi plush reads beautifully from bob + squash + rock + lean applied as a
 * transform around the sprite's FOOT point. Zero new art, zero credits, and it
 * cannot drift off-model the way generated frames did.
 *
 * THE ONE RULE THAT MATTERS: phase is driven by DISTANCE TRAVELLED, not by wall
 * clock. Tie it to time and the character moon-walks when it stops and skates when
 * the speed changes. Tie it to distance and the feet always agree with the floor.
 *
 * Emits WALK-LAB.html (live, open it) and WALK-STRIP.png (one cycle per variant).
 * Usage: node output/povlab/walklab.mjs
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
const CAST = { rabbit: jpg('photo_2026-05-11_21-02-46 (2).jpg'), fox: jpg('photo_2026-05-11_21-02-45 (2).jpg') }

const body = `
const LAYOUT = ${JSON.stringify(LAYOUT)}
const CAST = ${JSON.stringify(CAST)}
const W = 25, H = 50
const isWall = (c,r) => (c<0||c>=W||r<0||r>=H) ? true : LAYOUT[r][c] === '#'
const isDot  = (c,r) => (c>=0&&c<W&&r>=0&&r<H) && (LAYOUT[r][c]==='.'||LAYOUT[r][c]==='o')
const PAL = { page:'#0d0f15', floor:'#1b1510', floorLit:'#241c14', crown:'#d9c096',
  crownLit:'#efdcb8', side:'#9c7f56', sideDark:'#5f4c33', edge:'#2e2418',
  jade:'#7fd39a', gold:'#e8b451' }

/* the camera Tim picked */
const TILT = 0.86, WALLT = 0.25, VC = 13, C0 = 6, R0 = 4
const WALK_ROW = 8                     // row 8 is open right across, so a real walk
for (let c = C0; c < C0+VC; c++) if (isWall(c, WALK_ROW)) throw new Error('walk row blocked at col ' + c)

/* ---- RG-C5: every timing is a module const, and none of them can be reached by
   ---- anything that knows the win value. ---- */
const STEP_TILES = 0.5                 // one step per half tile of travel
const BOB_A      = 0.075               // bob amplitude, as a fraction of sprite height
const SQUASH_A   = 0.085
const ROCK_A     = 0.115               // radians
const LEAN_A     = 0.075

function keyed(img) {
  const k = document.createElement('canvas'); k.width = img.width; k.height = img.height
  const x = k.getContext('2d'); x.drawImage(img,0,0)
  const d = x.getImageData(0,0,k.width,k.height), p = d.data, w = k.width, h = k.height
  const isBg = (i) => (p[i+2]-p[i] > 18) && (p[i+2] > 70)
  const seen = new Uint8Array(w*h), st = []
  for (let c=0;c<w;c++){ st.push(c); st.push((h-1)*w+c) }
  for (let r=0;r<h;r++){ st.push(r*w); st.push(r*w+w-1) }
  while (st.length){ const q=st.pop(); if(seen[q])continue; seen[q]=1
    const i=q*4; if(!isBg(i))continue; p[i+3]=0
    const c=q%w, r=(q-c)/w
    if(c>0)st.push(q-1); if(c<w-1)st.push(q+1); if(r>0)st.push(q-w); if(r<h-1)st.push(q+w) }
  x.putImageData(d,0,0)
  let x0=w,y0=h,x1=0,y1=0
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){ if(p[(r*w+c)*4+3]>8){ if(c<x0)x0=c; if(c>x1)x1=c; if(r<y0)y0=r; if(r>y1)y1=r } }
  const t=document.createElement('canvas'); t.width=x1-x0+1; t.height=y1-y0+1
  t.getContext('2d').drawImage(k,x0,y0,t.width,t.height,0,0,t.width,t.height)
  return t
}

/* ---- THE SIX WALKS. each returns the transform for one phase p in [0,1). ---- */
const TAU = Math.PI*2
const WALKS = [
  ['BOB', 'pure vertical bob. the minimum that reads as walking.',
    p => ({ lift: BOB_A*Math.abs(Math.sin(Math.PI*p*2)), sx:1, sy:1, rot:0 })],
  ['SQUASH + BOB', 'bob, plus squash on the plant and stretch at the top. the classic.',
    p => { const up = Math.abs(Math.sin(Math.PI*p*2)), k = SQUASH_A*(1-2*up)
           return { lift: BOB_A*up, sx: 1+k, sy: 1-k, rot: 0 } }],
  ['ROCK', 'side-to-side tilt only. a waddle, no bounce.',
    p => ({ lift: 0, sx:1, sy:1, rot: ROCK_A*Math.sin(TAU*p) })],
  ['WADDLE', 'bob + squash + rock together. the full cute package.',
    p => { const up = Math.abs(Math.sin(Math.PI*p*2)), k = SQUASH_A*(1-2*up)
           return { lift: BOB_A*up*0.8, sx: 1+k, sy: 1-k, rot: ROCK_A*Math.sin(TAU*p) } }],
  ['HOP', 'a real little hop per step, with a squash on landing. energetic.',
    p => { const up = Math.pow(Math.abs(Math.sin(Math.PI*p*2)), 0.62)
           const k = SQUASH_A*1.5*(up < 0.12 ? (1 - up/0.12) : 0)
           return { lift: BOB_A*1.7*up, sx: 1+k, sy: 1-k, rot: 0 } }],
  ['LEAN + DIP', 'leans into the direction of travel, dips on each step. purposeful.',
    p => { const up = Math.abs(Math.sin(Math.PI*p*2))
           return { lift: BOB_A*0.5*up, sx:1, sy:1, rot: LEAN_A + ROCK_A*0.35*Math.sin(TAU*p) } }],
]

function drawBoard(g, PW, PH) {
  const T = PW/VC, TH = T*TILT, HG = T*WALLT
  const VR = Math.ceil((PH-HG)/TH)+1
  const px = c => (c-C0)*T, py = r => (r-R0)*TH + HG
  g.fillStyle = PAL.floor; g.fillRect(0,0,PW,PH)
  for (let r=R0;r<R0+VR;r++) {
    for (let c=C0;c<C0+VC;c++) if(!isWall(c,r)) {
      g.fillStyle = ((c+r)&1)?PAL.floor:PAL.floorLit; g.fillRect(px(c),py(r),T,TH) }
    for (let c=C0;c<C0+VC;c++) if(isWall(c,r)) {
      const x=px(c), yB=py(r)+TH
      if(!isWall(c,r+1)){ g.fillStyle=PAL.side; g.fillRect(x,yB-HG,T,HG)
        g.fillStyle=PAL.sideDark; g.fillRect(x,yB-HG*0.30,T,HG*0.30) }
      g.fillStyle=PAL.crown; g.fillRect(x,py(r)-HG,T,TH)
      g.fillStyle=PAL.crownLit; g.fillRect(x,py(r)-HG,T,Math.max(1,TH*0.09))
      g.fillStyle=PAL.edge; g.fillRect(x,py(r)-HG,1,TH) }
    for (let c=C0;c<C0+VC;c++) if(isDot(c,r)) {
      g.fillStyle=PAL.gold; g.beginPath(); g.ellipse(px(c)+T/2,py(r)+TH*0.6,T*0.17,T*0.17*(0.62*TILT+0.28),0,0,TAU); g.fill()
      g.fillStyle=PAL.jade; g.beginPath(); g.ellipse(px(c)+T/2,py(r)+TH*0.6,T*0.12,T*0.12*(0.62*TILT+0.28),0,0,TAU); g.fill() }
  }
  return { T, TH, px, py }
}

/* draw the walker at fractional board column col, on WALK_ROW, at cycle phase p */
function walker(g, spr, geo, col, p, fn) {
  const { T, TH, px, py } = geo
  const t = fn(p)
  const hpx = T*1.55, wpx = hpx*(spr.width/spr.height)
  const fx = px(col)+T/2, fy = py(WALK_ROW)+TH*0.92
  const lift = t.lift*hpx
  // contact shadow shrinks and fades as the character leaves the floor
  const s = 1 - t.lift*2.6
  g.save(); g.globalAlpha = 0.34*Math.max(0.25,s); g.fillStyle = '#000'
  g.beginPath(); g.ellipse(fx, fy, wpx*0.34*Math.max(0.45,s), wpx*0.13*Math.max(0.45,s), 0, 0, TAU); g.fill(); g.restore()
  g.save()
  g.translate(fx, fy - lift)
  if (t.rot) g.rotate(t.rot)
  g.scale(t.sx, t.sy)
  g.drawImage(spr, -wpx/2, -hpx, wpx, hpx)
  g.restore()
}
`

/* ---------- live page ---------- */
const live = `<!doctype html><meta charset="utf-8"><title>Swoobah walk lab</title><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:26px;color:#F0F0F0}
 h1{font-size:24px;letter-spacing:.12em}
 .s{color:#858585;font-size:13px;margin:6px 0 20px}
 .grid{display:grid;grid-template-columns:repeat(3,300px);gap:18px}
 .c{background:#161A23;border:1px solid #FFFFFF14;border-radius:10px;overflow:hidden}
 canvas{display:block;width:300px;height:240px}
 .cap{padding:9px 12px 12px}
 .n{color:#FFC83D;font-family:Consolas,monospace;font-size:14px;font-weight:700}
 .g{color:#98A1B3;font-size:11.5px;margin-top:4px;line-height:1.5}
</style>
<h1>CUTE WALK — SIX VARIANTS</h1>
<div class="s">Camera 2 at TILT 0.86 / WALL 0.25. Phase is driven by distance travelled, so it never moon-walks. No new art.</div>
<div class="grid" id="g"></div>
<script>${body}
const PW=300, PH=240
async function load(s){const i=new Image();i.src=s;await i.decode();return i}
;(async()=>{
  const spr = keyed(await load(CAST.rabbit))
  const cvs = WALKS.map(([n,d]) => {
    const el = document.createElement('div'); el.className='c'
    el.innerHTML = '<canvas width="'+PW+'" height="'+PH+'"></canvas><div class="cap"><div class="n">'+n+'</div><div class="g">'+d+'</div></div>'
    document.getElementById('g').appendChild(el); return el.querySelector('canvas').getContext('2d')
  })
  let col = C0+0.5
  let last = performance.now()
  function frame(now){
    const dt = Math.min(0.05, (now-last)/1000); last = now
    col += 2.2*dt                                     // tiles per second
    if (col > C0+VC-0.5) col = C0+0.5
    const dist = col - (C0+0.5)
    const p = (dist / STEP_TILES) % 1                 // <- DISTANCE, not time
    cvs.forEach((g,i) => { const geo = drawBoard(g,PW,PH); walker(g, spr, geo, col, p, WALKS[i][2]) })
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
})()
</script>`
writeFileSync(join(HERE, 'WALK-LAB.html'), live)

/* ---------- filmstrip for review ---------- */
const N = 8
const strip = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#F0F0F0}
 h1{font-size:22px;letter-spacing:.1em}
 .s{color:#858585;font-size:12.5px;margin:5px 0 18px}
 .row{margin-bottom:16px}
 .lab{color:#FFC83D;font-family:Consolas,monospace;font-size:13px;font-weight:700;margin-bottom:5px}
 .d{color:#98A1B3;font-size:11.5px;margin-bottom:6px}
 .fr{display:flex;gap:4px}
 canvas{display:block;background:#1b1510;border-radius:3px}
</style>
<h1>WALK CYCLE — ONE FULL STEP, EIGHT PHASES</h1>
<div class="s">Same sprite, same camera. Read left to right; the cycle loops back to frame 1.</div>
<div id="g"></div>
<script>${body}
// CH must clear sprite height (T*1.55) PLUS the tallest lift (HOP, 1.7*BOB_A) or
// the ears get cropped and the strip reads as a bug in the walk rather than in the frame.
const CW=104, CH=190
async function load(s){const i=new Image();i.src=s;await i.decode();return i}
;(async()=>{
  const spr = keyed(await load(CAST.rabbit))
  WALKS.forEach(([n,d,fn]) => {
    const row = document.createElement('div'); row.className='row'
    row.innerHTML = '<div class="lab">'+n+'</div><div class="d">'+d+'</div><div class="fr"></div>'
    document.getElementById('g').appendChild(row)
    const fr = row.querySelector('.fr')
    for (let i=0;i<${N};i++){
      const cv = document.createElement('canvas'); cv.width=CW; cv.height=CH; fr.appendChild(cv)
      const g = cv.getContext('2d')
      // a single corridor tile of floor, then the walker centred on it
      const T = CW*0.72, TH = T*TILT
      g.fillStyle = PAL.floor; g.fillRect(0,0,CW,CH)
      g.fillStyle = PAL.floorLit; g.fillRect(0, CH-TH-24, CW, TH)
      const geo = { T, TH, px:()=> (CW-T)/2, py:()=> CH-TH-24 }
      walker(g, spr, geo, 0, i/${N}, fn)
    }
  })
  window.__done = true
})()
</script>`
writeFileSync(join(HERE, '_strip.html'), strip)

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 1000, height: 1200, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_strip.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 60000 })
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1000, height: Math.ceil(h) + 30, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'WALK-STRIP.png'), fullPage: true })
await br.close()
console.log('WALK-STRIP.png + WALK-LAB.html written')
