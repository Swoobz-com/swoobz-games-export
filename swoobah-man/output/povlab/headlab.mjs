/* HEAD LAB — "just a head that looks like Pac-Man", proved with ZERO credits first.
 *
 * Tim's second idea is the strong one. Pac-Man's animation is a CHOMP, and a chomp
 * changes SHAPE without moving the character. No translation means no vestibular
 * load at any rate, which is why the arcade ran it at ~8 Hz for forty years.
 *
 * This spends nothing: it crops heads out of the crew renders we already have and
 * cuts the chomp with destination-out. If the idea reads here, generating proper
 * heads is worth credits. If it does not, we have learned that for free.
 *
 * Three chomp treatments, because a wedge through a photoreal face is not obviously
 * charming and I do not want to assume:
 *   1 WEDGE     classic Pac-Man bite, opening toward travel
 *   2 JAW       wedge from the lower edge only — a mouth, not a slice through the eyes
 *   3 SQUASH    no cut at all; the head squashes as if the mouth opened
 *
 * Usage: node output/povlab/headlab.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const GAME = join(HERE, '..', '..')
const CREW = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman'

const tbl = readFileSync(join(GAME, 'js', 'tables.js'), 'utf8')
const PPF = parseFloat(tbl.match(/BASE_PX_PER_FRAME\s*=\s*([\d.]+)/)[1])
const TILE_PX = parseInt(tbl.match(/var TILE\s*=\s*(\d+)/)[1], 10)
const TILES_PER_S = PPF * 60.60606 / TILE_PX

const jpg = (f) => 'data:image/jpeg;base64,' + readFileSync(join(CREW, f)).toString('base64')
const CAST = {
  rabbit: jpg('photo_2026-05-11_21-02-46 (2).jpg'),
  fox:    jpg('photo_2026-05-11_21-02-45 (2).jpg'),
  panda:  jpg('photo_2026-05-11_21-15-27.jpg'),
}

/* the real on-screen size, from camera 2: panel 380 wide / 13 cols -> T = 29.2px,
 * and the full body was drawn at T*1.55. A head-only sprite gets the same footprint. */
const T_PX = 380 / 13
const BODY_H = T_PX * 1.55
const HEAD_H = T_PX * 1.35

const html = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#F0F0F0}
 h1{font-size:22px;letter-spacing:.1em}
 .s{color:#858585;font-size:12.5px;margin:5px 0 18px;line-height:1.6}
 h2{font-size:14px;color:#FFC83D;font-family:Consolas,monospace;margin:20px 0 8px}
 .n{color:#98A1B3;font-size:11.5px;margin-bottom:8px}
 .fr{display:flex;gap:6px;align-items:flex-end;flex-wrap:wrap}
 canvas{display:block;background:#1b1510;border-radius:4px}
 .lab{color:#6d6d7a;font-family:Consolas,monospace;font-size:10px;margin-top:3px}
 .cell{text-align:center}
 .box{background:#161A23;border:1px solid #FFFFFF14;border-radius:9px;padding:12px 14px;margin-bottom:14px}
</style>
<h1>PAC-MAN HEADS — CUT FROM THE RENDERS WE ALREADY HAVE</h1>
<div class="s">No generation. Heads cropped from characterpacman/*.jpg, chomp cut with destination-out.<br>
Real in-game size is <b>${HEAD_H.toFixed(0)}px</b> tall (camera 2, 380px panel, 13 cols). Big rows are 4x for inspection.</div>
<div id="g"></div>
<script>
const CAST = ${JSON.stringify(CAST)}
const HEAD_H = ${HEAD_H}, BODY_H = ${BODY_H}
const TAU = Math.PI*2

function keyed(img){
  const k=document.createElement('canvas'); k.width=img.width; k.height=img.height
  const x=k.getContext('2d'); x.drawImage(img,0,0)
  const d=x.getImageData(0,0,k.width,k.height), p=d.data, w=k.width, h=k.height
  const isBg=(i)=>(p[i+2]-p[i]>18)&&(p[i+2]>70)
  const seen=new Uint8Array(w*h), st=[]
  for(let c=0;c<w;c++){st.push(c);st.push((h-1)*w+c)}
  for(let r=0;r<h;r++){st.push(r*w);st.push(r*w+w-1)}
  while(st.length){const q=st.pop(); if(seen[q])continue; seen[q]=1
    const i=q*4; if(!isBg(i))continue; p[i+3]=0
    const c=q%w,r=(q-c)/w
    if(c>0)st.push(q-1); if(c<w-1)st.push(q+1); if(r>0)st.push(q-w); if(r<h-1)st.push(q+w)}
  x.putImageData(d,0,0)
  let x0=w,y0=h,x1=0,y1=0
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){if(p[(r*w+c)*4+3]>8){if(c<x0)x0=c;if(c>x1)x1=c;if(r<y0)y0=r;if(r>y1)y1=r}}
  const t=document.createElement('canvas'); t.width=x1-x0+1; t.height=y1-y0+1
  t.getContext('2d').drawImage(k,x0,y0,t.width,t.height,0,0,t.width,t.height)
  return t
}

/* crop the head: the top FRAC of the keyed body, re-centred on its own ink. */
function headOf(spr, FRAC){
  const hh = Math.round(spr.height*FRAC)
  const c1 = document.createElement('canvas'); c1.width=spr.width; c1.height=hh
  c1.getContext('2d').drawImage(spr, 0,0, spr.width,hh, 0,0, spr.width,hh)
  const g1 = c1.getContext('2d'), d = g1.getImageData(0,0,c1.width,hh).data
  let x0=c1.width,x1=0
  for(let r=0;r<hh;r++)for(let c=0;c<c1.width;c++){ if(d[(r*c1.width+c)*4+3]>8){ if(c<x0)x0=c; if(c>x1)x1=c } }
  const t=document.createElement('canvas'); t.width=x1-x0+1; t.height=hh
  t.getContext('2d').drawImage(c1, x0,0, t.width,hh, 0,0, t.width,hh)
  return t
}

/* open = 0 (closed) .. 1 (widest). dir in radians: 0 = east. */
function drawHead(g, head, cx, cy, hpx, open, mode, dir){
  const w = hpx*(head.width/head.height)
  const off = document.createElement('canvas'); off.width=Math.ceil(w); off.height=Math.ceil(hpx)
  const o = off.getContext('2d')
  if (mode === 'SQUASH') {
    const k = 0.30*open
    o.drawImage(head, 0, 0, off.width, off.height)
    g.save(); g.translate(cx, cy)
    g.scale(1+k*0.45, 1-k)
    g.drawImage(off, -w/2, -hpx/2, w, hpx)
    g.restore(); return
  }
  o.drawImage(head, 0, 0, off.width, off.height)
  o.globalCompositeOperation = 'destination-out'
  const R = Math.max(off.width, off.height)
  if (mode === 'WEDGE') {
    const half = (Math.PI*0.40) * open
    if (half > 0.001) {
      o.beginPath(); o.moveTo(off.width/2, off.height*0.55)
      o.arc(off.width/2, off.height*0.55, R, dir-half, dir+half); o.closePath(); o.fill()
    }
  } else { // JAW — hinge at the mouth, open downward only
    const half = (Math.PI*0.30) * open
    if (half > 0.001) {
      const hx = off.width/2, hy = off.height*0.52
      o.beginPath(); o.moveTo(hx, hy)
      o.arc(hx, hy, R, Math.PI*0.5 - half, Math.PI*0.5 + half); o.closePath(); o.fill()
    }
  }
  g.drawImage(off, cx - w/2, cy - hpx/2, w, hpx)
}

const NAMES = ['rabbit','fox','panda']
const MODES = [
  ['WEDGE',  'classic Pac-Man bite, opening toward travel. cuts straight through the face.'],
  ['JAW',    'hinged at the mouth line, opens downward only. the eyes and beanie survive.'],
  ['SQUASH', 'no cut at all — the head squashes as if the mouth dropped. safest, least Pac-Man.'],
]
const PHASES = 6

async function load(s){const i=new Image();i.src=s;await i.decode();return i}
;(async()=>{
  const bodies = {}, heads = {}
  for (const n of NAMES){ bodies[n] = keyed(await load(CAST[n])); heads[n] = headOf(bodies[n], 0.46) }
  const host = document.getElementById('g')

  // ---- row 1: is a head still readable at real size? head vs body, 1x and 4x
  const b1 = document.createElement('div'); b1.className='box'
  b1.innerHTML = '<h2>1 · DOES A HEAD STILL READ AT REAL SIZE?</h2>' +
    '<div class="n">left pair 1x (what the player sees) · right pair 4x. body '+BODY_H.toFixed(0)+'px vs head '+HEAD_H.toFixed(0)+'px.</div><div class="fr"></div>'
  host.appendChild(b1)
  const f1 = b1.querySelector('.fr')
  for (const mult of [1,4]) for (const n of NAMES) for (const [what, src, hh] of [['body',bodies,BODY_H],['head',heads,HEAD_H]]) {
    const W = Math.ceil(hh*mult*(src[n].width/src[n].height))+8, Hh = Math.ceil(hh*mult)+8
    const cell = document.createElement('div'); cell.className='cell'
    cell.innerHTML = '<canvas width="'+W+'" height="'+Hh+'"></canvas><div class="lab">'+n+' '+what+' '+mult+'x</div>'
    f1.appendChild(cell)
    const g = cell.querySelector('canvas').getContext('2d')
    g.imageSmoothingQuality='high'
    g.drawImage(src[n], 4, 4, W-8, Hh-8)
  }

  // ---- rows 2-4: the three chomps, one cycle each, at 4x
  MODES.forEach(([mode, note])=>{
    const b = document.createElement('div'); b.className='box'
    b.innerHTML = '<h2>'+mode+'</h2><div class="n">'+note+'</div><div class="fr"></div>'
    host.appendChild(b)
    const fr = b.querySelector('.fr')
    for (const n of NAMES) {
      for (let i=0;i<PHASES;i++){
        const open = Math.abs(Math.sin(Math.PI*i/PHASES))
        const S = 4, W = Math.ceil(HEAD_H*S*(heads[n].width/heads[n].height))+10, Hh = Math.ceil(HEAD_H*S)+10
        const cell = document.createElement('div'); cell.className='cell'
        cell.innerHTML = '<canvas width="'+W+'" height="'+Hh+'"></canvas>'
        fr.appendChild(cell)
        const g = cell.querySelector('canvas').getContext('2d')
        g.imageSmoothingQuality='high'
        drawHead(g, heads[n], W/2, Hh/2, HEAD_H*S, open, mode, 0)
      }
      const sp = document.createElement('div'); sp.style.width='14px'; fr.appendChild(sp)
    }
  })

  // ---- row 5: the chomp at REAL size, which is the only size that matters
  const b5 = document.createElement('div'); b5.className='box'
  b5.innerHTML = '<h2>5 · THE SAME THING AT REAL SIZE ('+HEAD_H.toFixed(0)+'px)</h2>' +
    '<div class="n">this is what a player actually sees. if the chomp does not read here it does not read.</div><div class="fr"></div>'
  host.appendChild(b5)
  const f5 = b5.querySelector('.fr')
  MODES.forEach(([mode])=>{
    for (let i=0;i<PHASES;i++){
      const open = Math.abs(Math.sin(Math.PI*i/PHASES))
      const W = Math.ceil(HEAD_H*(heads.rabbit.width/heads.rabbit.height))+8, Hh=Math.ceil(HEAD_H)+8
      const cell=document.createElement('div'); cell.className='cell'
      cell.innerHTML='<canvas width="'+W+'" height="'+Hh+'"></canvas>'
      f5.appendChild(cell)
      const g=cell.querySelector('canvas').getContext('2d')
      g.imageSmoothingQuality='high'
      drawHead(g, heads.rabbit, W/2, Hh/2, HEAD_H, open, mode, 0)
    }
    const sp=document.createElement('div'); sp.style.width='16px'; sp.innerHTML='<div class="lab">'+mode+'</div>'; f5.appendChild(sp)
  })
  window.__done = true
})()
</script>`

writeFileSync(join(HERE, '_head.html'), html)
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 1240, height: 1000, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_head.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 60000 })
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1240, height: Math.ceil(h) + 24, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'HEAD-LAB.png'), fullPage: true })
await br.close()
console.log('HEAD-LAB.png written · real head size', HEAD_H.toFixed(1), 'px · speed', TILES_PER_S.toFixed(2), 'tiles/s')
