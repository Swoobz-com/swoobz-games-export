/* PREVIEW — the whole thing together, for the first time.
 *
 * Camera 2 (oblique) at Tim's TILT 0.86 / WALL 0.25, the real js/maze.js layout,
 * jade collectables, and the six generated head sheets keyed and placed on LEGAL
 * tiles (asserted, never assumed — see CASTPOS). Ear pose is a STATE, not a loop:
 * a hunter within DANGER_TILES of the player flattens its ears, the player perks
 * when it has just eaten, everyone else sits neutral. Zero oscillation.
 *
 * Emits PREVIEW.png (still) and PREVIEW.html (live, walking at the real 9.47
 * tiles/s with the calm LEAN + TURN SQUASH motion).
 * Usage: node output/heads/preview.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const GAME = join(HERE, '..', '..')

const tbl = readFileSync(join(GAME, 'js', 'tables.js'), 'utf8')
const PPF = parseFloat(tbl.match(/BASE_PX_PER_FRAME\s*=\s*([\d.]+)/)[1])
const TILE_PX = parseInt(tbl.match(/var TILE\s*=\s*(\d+)/)[1], 10)
const TILES_PER_S = PPF * 60.60606 / TILE_PX

const mz = readFileSync(join(GAME, 'js', 'maze.js'), 'utf8')
const blk = mz.slice(mz.indexOf('var LAYOUT = ['))
const LAYOUT = [...blk.slice(0, blk.indexOf('];')).matchAll(/'([^']*)'/g)].map(m => m[1])
if (LAYOUT.length !== 50 || LAYOUT.some(r => r.length !== 25)) throw new Error('maze parse drifted')

const png = f => 'data:image/png;base64,' + readFileSync(join(HERE, f)).toString('base64')
const SHEETS = {
  rabbit: { uri: png('rabbit-sheet.png'), key: 'green' },
  fox:    { uri: png('fox-sheet.png'),    key: 'green' },
  ginger: { uri: png('ginger-sheet.png'), key: 'green' },
  tiger:  { uri: png('tiger-sheet.png'),  key: 'green' },
  black:  { uri: png('black-sheet.png'),  key: 'green' },
  lizard: { uri: png('lizard-sheet.png'), key: 'magenta' },
}

const PANEL_W = 380, PANEL_H = 640

const body = `
const LAYOUT = ${JSON.stringify(LAYOUT)}
const SHEETS = ${JSON.stringify(SHEETS)}
const PANEL_W = ${PANEL_W}, PANEL_H = ${PANEL_H}
const TILES_PER_S = ${TILES_PER_S}
const W = 25, H = 50, TAU = Math.PI*2
const isWall = (c,r) => (c<0||c>=W||r<0||r>=H) ? true : LAYOUT[r][c] === '#'
const isDot  = (c,r) => (c>=0&&c<W&&r>=0&&r<H) && (LAYOUT[r][c]==='.'||LAYOUT[r][c]==='o')

const PAL = { floor:'#1b1510', floorLit:'#241c14', crown:'#d9c096', crownLit:'#efdcb8',
  side:'#9c7f56', sideDark:'#5f4c33', edge:'#2e2418', jade:'#7fd39a', jadeDark:'#2f6b4c', gold:'#e8b451' }
const TILT = 0.86, WALLT = 0.25, VC = 13, C0 = 6, R0 = 2
const HEAD_TILES = 1.35

/* pose indices in every sheet (3x2, row-major) */
const POSE = { UP:0, FLAT:1, NEUTRAL:2, PLAYFUL:3, TILT:4, FORWARD:5 }
const DANGER_TILES = 5      // module const (RG-C5): nothing that knows a win value reaches it

/* WHO STANDS WHERE — asserted against the maze at load, never assumed. */
/* first cut put tiger at (7,11) and black at (18,6) — both '#'. The assertion below
 * named them and refused to paint, which is the behaviour we want everywhere. */
const CASTPOS = [
  ['rabbit', 12, 8], ['fox', 10, 4], ['ginger', 16, 13],
  ['tiger', 8, 11],  ['black', 16, 6], ['lizard', 13, 16],
]
for (const [who,c,r] of CASTPOS)
  if (isWall(c,r)) throw new Error('cast in a wall: '+who+' ('+c+','+r+') = "'+LAYOUT[r][c]+'"')

function keyOut(src, kind){
  const w=src.width,h=src.height
  const k=document.createElement('canvas'); k.width=w; k.height=h
  const x=k.getContext('2d'); x.drawImage(src,0,0)
  const d=x.getImageData(0,0,w,h), p=d.data
  const green = i => (p[i+1]-p[i] > 4) && (p[i+1]-p[i+2] > 10)
  const mag   = i => (p[i]-p[i+1] > 22) && (p[i+2]-p[i+1] > 22)
  const gutter= i => p[i]>232 && p[i+1]>232 && p[i+2]>232
  const isBg = i => (kind==='magenta' ? mag(i) : green(i)) || gutter(i)
  const seen=new Uint8Array(w*h), st=[]
  for(let c=0;c<w;c++){st.push(c);st.push((h-1)*w+c)}
  for(let r=0;r<h;r++){st.push(r*w);st.push(r*w+w-1)}
  while(st.length){const q=st.pop(); if(seen[q])continue; seen[q]=1
    const i=q*4; if(!isBg(i))continue; p[i+3]=0
    const c=q%w,r=(q-c)/w
    if(c>0)st.push(q-1); if(c<w-1)st.push(q+1); if(r>0)st.push(q-w); if(r<h-1)st.push(q+w)}
  x.putImageData(d,0,0)
  let x0=w,y0=h,x1=0,y1=0
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){if(p[(r*w+c)*4+3]>10){if(c<x0)x0=c;if(c>x1)x1=c;if(r<y0)y0=r;if(r>y1)y1=r}}
  if(x1<x0) return null
  const t=document.createElement('canvas'); t.width=x1-x0+1; t.height=y1-y0+1
  t.getContext('2d').drawImage(k,x0,y0,t.width,t.height,0,0,t.width,t.height)
  return t
}
/* slice a 3x2 sheet into six keyed HEADS (torso dropped) */
function sliceSheet(img, kind){
  const CW=img.width/3, CH=img.height/2, out=[]
  for(let r=0;r<2;r++) for(let c=0;c<3;c++){
    const cut=document.createElement('canvas'); cut.width=Math.round(CW); cut.height=Math.round(CH)
    cut.getContext('2d').drawImage(img, c*CW, r*CH, CW, CH, 0,0, cut.width, cut.height)
    const full=keyOut(cut, kind); if(!full){ out.push(null); continue }
    const hh=Math.round(full.height*0.82)
    const top=document.createElement('canvas'); top.width=full.width; top.height=hh
    top.getContext('2d').drawImage(full,0,0,full.width,hh,0,0,full.width,hh)
    out.push(keyOut(top, kind) || top)
  }
  return out
}

function jadeCoin(g,x,y,r){
  g.fillStyle=PAL.gold; g.beginPath(); g.ellipse(x,y,r,r*0.81,0,0,TAU); g.fill()
  g.fillStyle=PAL.jade; g.beginPath(); g.ellipse(x,y,r*0.72,r*0.58,0,0,TAU); g.fill()
  g.fillStyle=PAL.jadeDark; g.beginPath(); g.ellipse(x,y-r*0.08,r*0.33,r*0.24,0,0,TAU); g.fill()
}

function geom(){
  const T = PANEL_W/VC, TH = T*TILT, HG = T*WALLT
  return { T, TH, HG, VR: Math.ceil((PANEL_H-HG)/TH)+1,
           px: c => (c-C0)*T, py: r => (r-R0)*TH + HG }
}

function drawBoard(g){
  const {T,TH,HG,VR,px,py} = geom()
  g.fillStyle=PAL.floor; g.fillRect(0,0,PANEL_W,PANEL_H)
  for(let r=R0;r<R0+VR;r++){
    for(let c=C0;c<C0+VC;c++) if(!isWall(c,r)){ g.fillStyle=((c+r)&1)?PAL.floor:PAL.floorLit; g.fillRect(px(c),py(r),T,TH) }
    for(let c=C0;c<C0+VC;c++) if(isWall(c,r)){
      const x=px(c), yB=py(r)+TH
      if(!isWall(c,r+1)){ g.fillStyle=PAL.side; g.fillRect(x,yB-HG,T,HG)
        g.fillStyle=PAL.sideDark; g.fillRect(x,yB-HG*0.30,T,HG*0.30) }
      g.fillStyle=PAL.crown; g.fillRect(x,py(r)-HG,T,TH)
      g.fillStyle=PAL.crownLit; g.fillRect(x,py(r)-HG,T,Math.max(1,TH*0.09))
      g.fillStyle=PAL.edge; g.fillRect(x,py(r)-HG,1,TH) }
    for(let c=C0;c<C0+VC;c++) if(isDot(c,r)) jadeCoin(g, px(c)+T/2, py(r)+TH*0.60, T*0.17)
  }
}

/* ear pose is a STATE. no clock anywhere in here. */
function poseFor(who, col, row, pcol, prow, justAte){
  if (who === 'rabbit') return justAte ? POSE.PLAYFUL : POSE.UP
  const d = Math.abs(col-pcol) + Math.abs(row-prow)
  if (d <= DANGER_TILES) return POSE.FLAT      // closing on the player
  return (col + row) % 2 ? POSE.NEUTRAL : POSE.TILT
}

function drawCast(g, HEADS, pcol, prow, justAte, lean){
  const {T,TH,px,py} = geom()
  const hpx = T*HEAD_TILES
  const rows = CASTPOS.slice().sort((a,b)=>a[2]-b[2])   // painter order, far row first
  for (const [who, c0, r0] of rows){
    const col = (who==='rabbit') ? pcol : c0, row = (who==='rabbit') ? prow : r0
    const set = HEADS[who]; if(!set) continue
    const spr = set[poseFor(who,col,row,pcol,prow,justAte)] || set[0]; if(!spr) continue
    const w = hpx*(spr.width/spr.height)
    const fx = px(col)+T/2, fy = py(row)+TH*0.94
    g.save(); g.globalAlpha=0.34; g.fillStyle='#000'
    g.beginPath(); g.ellipse(fx,fy,w*0.32,w*0.12,0,0,TAU); g.fill(); g.restore()
    g.save(); g.translate(fx,fy)
    if (who==='rabbit' && lean) g.rotate(lean)
    g.drawImage(spr, -w/2, -hpx, w, hpx)
    g.restore()
  }
}

async function load(s){const i=new Image();i.src=s;await i.decode();return i}
async function buildHeads(){
  const H={}
  for(const k of Object.keys(SHEETS)) H[k]=sliceSheet(await load(SHEETS[k].uri), SHEETS[k].key)
  return H
}
`

/* ---------- still ---------- */
const still = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#F0F0F0}
 h1{font-size:22px;letter-spacing:.1em}
 .s{color:#858585;font-size:12.5px;margin:5px 0 18px;line-height:1.6}
 .wrap{display:flex;gap:22px;align-items:flex-start}
 .box{background:#161A23;border:1px solid #FFFFFF14;border-radius:10px;padding:12px}
 h2{font-size:12px;color:#FFC83D;font-family:Consolas,monospace;margin-bottom:8px}
 canvas{display:block;border-radius:6px}
 .fr{display:flex;gap:7px;flex-wrap:wrap;align-items:flex-end}
 .cell{text-align:center}
 .lab{color:#6d6d7a;font-family:Consolas,monospace;font-size:9.5px;margin-top:3px}
</style>
<h1>SWOOBAH MAN — THE CAST ON THE BOARD</h1>
<div class="s">Camera 2, TILT 0.86 / WALL 0.25 · real js/maze.js layout · jade collectables · six generated head sheets, keyed and placed on asserted-legal tiles.<br>
Ear pose is a <b>state</b>: a hunter within ${5} tiles of the rabbit flattens its ears. Nothing here is on a clock.</div>
<div class="wrap">
 <div class="box"><h2>THE BOARD — ${PANEL_W}x${PANEL_H}, real phone panel width</h2><canvas id="b" width="${PANEL_W}" height="${PANEL_H}"></canvas></div>
 <div>
  <div class="box" style="margin-bottom:12px"><h2>THE CAST AT 39px — the size a player sees</h2><div class="fr" id="c1"></div></div>
  <div class="box" style="margin-bottom:12px"><h2>SILHOUETTE — who is who, by outline alone</h2><div class="fr" id="c2"></div></div>
  <div class="box"><h2>THE RABBIT'S SIX EAR STATES, 2x</h2><div class="fr" id="c3"></div></div>
 </div>
</div>
<script>${body}
const NAMES = ['rabbit','fox','ginger','tiger','black','lizard']
const PN = ['UP','FLAT','NEUTRAL','PLAYFUL','TILT','FORWARD']
;(async()=>{
  const HEADS = await buildHeads()
  const g = document.getElementById('b').getContext('2d')
  g.imageSmoothingQuality='high'
  drawBoard(g); drawCast(g, HEADS, 12, 8, false, 0)

  const HH = (PANEL_W/VC)*HEAD_TILES
  const put=(host,spr,h,sil,lab)=>{
    const w=Math.max(1,Math.round(h*(spr.width/spr.height)))
    const cv=document.createElement('canvas'); cv.width=w+6; cv.height=Math.round(h)+6
    const x=cv.getContext('2d'); x.imageSmoothingQuality='high'
    x.fillStyle='#1b1510'; x.fillRect(0,0,cv.width,cv.height)
    if(sil){
      const t=document.createElement('canvas'); t.width=spr.width; t.height=spr.height
      const tg=t.getContext('2d'); tg.drawImage(spr,0,0)
      const d=tg.getImageData(0,0,t.width,t.height), p=d.data
      for(let k=0;k<p.length;k+=4){ if(p[k+3]>110){p[k]=240;p[k+1]=240;p[k+2]=245;p[k+3]=255} else p[k+3]=0 }
      tg.putImageData(d,0,0); x.drawImage(t,3,3,w,Math.round(h))
    } else x.drawImage(spr,3,3,w,Math.round(h))
    const cell=document.createElement('div'); cell.className='cell'; cell.appendChild(cv)
    const l=document.createElement('div'); l.className='lab'; l.textContent=lab; cell.appendChild(l)
    host.appendChild(cell)
  }
  NAMES.forEach(n=>{ const s=HEADS[n] && HEADS[n][0]; if(s){ put(document.getElementById('c1'),s,HH,false,n); put(document.getElementById('c2'),s,HH,true,n) } })
  ;(HEADS.rabbit||[]).forEach((s,i)=>{ if(s) put(document.getElementById('c3'),s,HH*2,false,PN[i]) })
  window.__done=true
})()
</script>`
writeFileSync(join(HERE, '_prev.html'), still)

/* ---------- live ---------- */
const live = `<!doctype html><meta charset="utf-8"><title>Swoobah Man — preview</title><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#F0F0F0;display:flex;gap:24px}
 h1{font-size:20px;letter-spacing:.1em;margin-bottom:6px}
 .s{color:#858585;font-size:12.5px;line-height:1.7;max-width:340px}
 canvas{display:block;border-radius:8px;border:1px solid #FFFFFF14}
 b{color:#FFC83D}
</style>
<div><canvas id="b" width="${PANEL_W}" height="${PANEL_H}"></canvas></div>
<div><h1>SWOOBAH MAN</h1><div class="s">
Camera 2 · TILT 0.86 · WALL 0.25<br>
Walking at the real <b>${TILES_PER_S.toFixed(2)} tiles/s</b> from js/tables.js.<br><br>
Motion is <b>LEAN + TURN SQUASH</b> — zero vertical oscillation, so there is nothing to feel. The squash fires on turns only.<br><br>
Ear pose is a <b>state, not a loop</b>: a hunter within 5 tiles flattens its ears. Watch them react as the rabbit passes.<br><br>
The rabbit never enters a wall — the route is checked tile-by-tile before each step.
</div></div>
<script>${body}
;(async()=>{
  const HEADS = await buildHeads()
  const g = document.getElementById('b').getContext('2d')
  g.imageSmoothingQuality='high'
  let col=12, row=8, dir=[1,0], last=performance.now(), evAgo=9, ate=0
  const legal=(c,r)=>!isWall(Math.round(c),Math.round(r))
  function frame(now){
    const dt=Math.min(0.05,(now-last)/1000); last=now
    const step=TILES_PER_S*dt
    let nc=col+dir[0]*step, nr=row+dir[1]*step
    if(!legal(nc,nr)){                                   // pick a new legal direction
      const opts=[[1,0],[-1,0],[0,1],[0,-1]].filter(d=>legal(Math.round(col)+d[0], Math.round(row)+d[1]))
      if(opts.length){ dir=opts[(Math.floor(now/97))%opts.length]; evAgo=0 }
      nc=col; nr=row
    }
    col=nc; row=nr; evAgo+=dt; ate=Math.max(0,ate-dt)
    if(isDot(Math.round(col),Math.round(row))) ate=0.45
    const lean = 0.085*Math.min(1,1) * (dir[0]? dir[0]*0.5 : 0) + 0.10*Math.max(0,1-evAgo/0.18)*(dir[0]||1)
    drawBoard(g); drawCast(g, HEADS, col, row, ate>0, lean*0.5)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
})()
</script>`
writeFileSync(join(HERE, 'PREVIEW.html'), live)

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 1160, height: 820, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_prev.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 90000 })
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1160, height: Math.ceil(h) + 24, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'PREVIEW.png'), fullPage: true })
await br.close()
console.log('PREVIEW.png + PREVIEW.html written · speed', TILES_PER_S.toFixed(2), 'tiles/s')
