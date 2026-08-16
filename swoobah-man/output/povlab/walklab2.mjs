/* WALK LAB 2 — the calm set, judged at the REAL player speed.
 *
 * Tim: "people will get annoyed or maybe sick from the hopping maybe walking?"
 * He is right, and the arithmetic is brutal. From js/tables.js:
 *     BASE_PX_PER_FRAME 1.25 @ 60.60606 Hz, TILE 8  ->  9.47 tiles/s at 100%
 * Walk lab 1 animated at 2.2 tiles/s — under a quarter of real speed. At the real
 * speed its STEP_TILES=0.5 cycle produces 37.9 BOBS PER SECOND. That is not a
 * walk cycle, it is a vertical strobe, and HOP does it with the largest amplitude
 * in the set.
 *
 * So this lab does two things: it runs every candidate at 9.47 tiles/s, and it
 * PLOTS head height against time so the frequency is visible instead of felt.
 *
 * Emits WALK-CALM.html (live, real speed) and WALK-TRACE.png (the measurement).
 * Usage: node output/povlab/walklab2.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const GAME = join(HERE, '..', '..')
const CREW = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman'

/* pull the speed facts out of the shipped table rather than restating them */
const tbl = readFileSync(join(GAME, 'js', 'tables.js'), 'utf8')
const PPF = parseFloat(tbl.match(/BASE_PX_PER_FRAME\s*=\s*([\d.]+)/)[1])
const TILE = parseInt(tbl.match(/var TILE\s*=\s*(\d+)/)[1], 10)
const FPS = 60.60606
const TILES_PER_S = PPF * FPS / TILE
if (!(TILES_PER_S > 8 && TILES_PER_S < 11)) throw new Error('speed parse looks wrong: ' + TILES_PER_S)

const mazeSrc = readFileSync(join(GAME, 'js', 'maze.js'), 'utf8')
const blk = mazeSrc.slice(mazeSrc.indexOf('var LAYOUT = ['))
const LAYOUT = [...blk.slice(0, blk.indexOf('];')).matchAll(/'([^']*)'/g)].map(m => m[1])
if (LAYOUT.length !== 50) throw new Error('maze parse drifted')

const jpg = (f) => 'data:image/jpeg;base64,' + readFileSync(join(CREW, f)).toString('base64')
const RABBIT = jpg('photo_2026-05-11_21-02-46 (2).jpg')

const body = `
const LAYOUT = ${JSON.stringify(LAYOUT)}
const RABBIT = ${JSON.stringify(RABBIT)}
const TILES_PER_S = ${TILES_PER_S}
const W = 25, H = 50
const isWall = (c,r) => (c<0||c>=W||r<0||r>=H) ? true : LAYOUT[r][c] === '#'
const isDot  = (c,r) => (c>=0&&c<W&&r>=0&&r<H) && (LAYOUT[r][c]==='.'||LAYOUT[r][c]==='o')
const PAL = { floor:'#1b1510', floorLit:'#241c14', crown:'#d9c096', crownLit:'#efdcb8',
  side:'#9c7f56', sideDark:'#5f4c33', edge:'#2e2418', jade:'#7fd39a', gold:'#e8b451' }
const TILT = 0.86, WALLT = 0.25, VC = 13, C0 = 6, R0 = 4, WALK_ROW = 8
const TAU = Math.PI*2

/* comfort envelope — all module consts (RG-C5) */
const CALM_A      = 0.030   // the most vertical excursion any calm variant may use
const COMFORT_HZ  = 2.0     // below this, full amplitude is fine
const CUTOFF_HZ   = 5.0     // above this, vertical motion is suppressed entirely
const LEAN_A      = 0.085
const BREATHE_HZ  = 0.45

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

/* every variant is f(distTiles, speedTiles) -> {lift, sx, sy, rot}
   lift is a FRACTION of sprite height. */
const VARIANTS = [
  ['A · LEAN ONLY', '0 Hz. no vertical motion at all — the body just tips into travel and rights itself when you stop.',
   (d, v) => ({ lift:0, sx:1, sy:1, rot: LEAN_A * Math.min(1, v/3) })],

  ['B · LEAN + TURN SQUASH', 'lean, plus one squash impulse when you START, STOP or TURN. fires on events, not on a clock.',
   (d, v, ev) => { const k = 0.10 * Math.max(0, 1 - ev/0.18)
     return { lift:0, sx: 1+k, sy: 1-k, rot: LEAN_A * Math.min(1, v/3) } }],

  ['C · ADAPTIVE BOB', 'bobs cutely when you are slow, and flattens itself to a lean as speed rises past the comfort band.',
   (d, v) => { const hz = v / 1.0
     const fade = Math.max(0, Math.min(1, (CUTOFF_HZ - hz) / (CUTOFF_HZ - COMFORT_HZ)))
     const up = Math.abs(Math.sin(Math.PI * d))
     return { lift: CALM_A*1.6*fade*up, sx:1, sy:1, rot: LEAN_A*Math.min(1,v/3)*(1-fade*0.4) } }],

  ['D · SLOW STEP', 'a real cycle, but one step every 3 tiles and a third of the amplitude. 6.3 bobs/s at full speed.',
   (d) => { const up = Math.abs(Math.sin(Math.PI * d/3))
     return { lift: CALM_A*up, sx: 1+0.03*(1-2*up), sy: 1-0.03*(1-2*up), rot: 0 } }],

  ['E · BREATHE WHEN STILL', 'dead still while moving; breathes slowly only when you stop. nothing oscillates during a chase.',
   (d, v, ev, t) => { const idle = v < 0.5 ? 1 : 0
     const b = Math.sin(TAU*BREATHE_HZ*t) * idle
     return { lift: 0, sx: 1-0.022*b, sy: 1+0.022*b, rot: LEAN_A*Math.min(1,v/3) } }],

  ['F · WADDLE (lab-1 control)', 'what I showed you last time, now running at the REAL 9.47 tiles/s. 37.9 bobs/s.',
   (d) => { const up = Math.abs(Math.sin(Math.PI*d*2/0.5))
     const k = 0.085*(1-2*up)
     return { lift: 0.075*up*0.8, sx: 1+k, sy: 1-k, rot: 0.115*Math.sin(TAU*d/0.5) } }],
]

function drawBoard(g, PW, PH){
  const T = PW/VC, TH = T*TILT, HG = T*WALLT
  const VR = Math.ceil((PH-HG)/TH)+1
  const px = c => (c-C0)*T, py = r => (r-R0)*TH + HG
  g.fillStyle = PAL.floor; g.fillRect(0,0,PW,PH)
  for(let r=R0;r<R0+VR;r++){
    for(let c=C0;c<C0+VC;c++) if(!isWall(c,r)){ g.fillStyle=((c+r)&1)?PAL.floor:PAL.floorLit; g.fillRect(px(c),py(r),T,TH) }
    for(let c=C0;c<C0+VC;c++) if(isWall(c,r)){
      const x=px(c), yB=py(r)+TH
      if(!isWall(c,r+1)){ g.fillStyle=PAL.side; g.fillRect(x,yB-HG,T,HG)
        g.fillStyle=PAL.sideDark; g.fillRect(x,yB-HG*0.30,T,HG*0.30) }
      g.fillStyle=PAL.crown; g.fillRect(x,py(r)-HG,T,TH)
      g.fillStyle=PAL.crownLit; g.fillRect(x,py(r)-HG,T,Math.max(1,TH*0.09))
      g.fillStyle=PAL.edge; g.fillRect(x,py(r)-HG,1,TH) }
    for(let c=C0;c<C0+VC;c++) if(isDot(c,r)){
      g.fillStyle=PAL.gold; g.beginPath(); g.ellipse(px(c)+T/2,py(r)+TH*0.6,T*0.16,T*0.16*0.81,0,0,TAU); g.fill()
      g.fillStyle=PAL.jade; g.beginPath(); g.ellipse(px(c)+T/2,py(r)+TH*0.6,T*0.11,T*0.11*0.81,0,0,TAU); g.fill() }
  }
  return { T, TH, px, py }
}

function walker(g, spr, geo, col, t){
  const { T, TH, px, py } = geo
  const hpx = T*1.55, wpx = hpx*(spr.width/spr.height)
  const fx = px(col)+T/2, fy = py(WALK_ROW)+TH*0.92
  const lift = t.lift*hpx
  const s = 1 - t.lift*2.6
  g.save(); g.globalAlpha=0.34*Math.max(0.3,s); g.fillStyle='#000'
  g.beginPath(); g.ellipse(fx,fy,wpx*0.34*Math.max(0.5,s),wpx*0.13*Math.max(0.5,s),0,0,TAU); g.fill(); g.restore()
  g.save(); g.translate(fx, fy-lift)
  if(t.rot) g.rotate(t.rot)
  g.scale(t.sx, t.sy)
  g.drawImage(spr, -wpx/2, -hpx, wpx, hpx)
  g.restore()
}
`

/* ---------- live, at real speed ---------- */
const live = `<!doctype html><meta charset="utf-8"><title>Swoobah walk — calm set</title><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:26px;color:#F0F0F0}
 h1{font-size:23px;letter-spacing:.1em}
 .s{color:#858585;font-size:13px;margin:6px 0 4px}
 .w{color:#FF4135;font-size:13px;margin-bottom:18px}
 .grid{display:grid;grid-template-columns:repeat(3,300px);gap:18px}
 .c{background:#161A23;border:1px solid #FFFFFF14;border-radius:10px;overflow:hidden}
 .c.ctrl{border-color:#FF4135}
 canvas{display:block;width:300px;height:230px}
 .cap{padding:9px 12px 12px}
 .n{color:#FFC83D;font-family:Consolas,monospace;font-size:13px;font-weight:700}
 .g{color:#98A1B3;font-size:11.5px;margin-top:4px;line-height:1.5}
</style>
<h1>WALK — THE CALM SET, AT REAL SPEED</h1>
<div class="s">Every panel runs at the shipped player speed of ${TILES_PER_S.toFixed(2)} tiles/s (js/tables.js BASE_PX_PER_FRAME 1.25 @ 60.606 Hz, TILE 8). The character walks, pauses at each end, and turns around — so you can see start, stop and steady state.</div>
<div class="w">F is last session's WADDLE at that same real speed. It is the control, not a candidate.</div>
<div class="grid" id="g"></div>
<script>${body}
const PW=300, PH=230
async function load(s){const i=new Image();i.src=s;await i.decode();return i}
;(async()=>{
  const spr = keyed(await load(RABBIT))
  const cvs = VARIANTS.map(([n,d],i)=>{
    const el=document.createElement('div'); el.className='c'+(i===5?' ctrl':'')
    el.innerHTML='<canvas width="'+PW+'" height="'+PH+'"></canvas><div class="cap"><div class="n">'+n+'</div><div class="g">'+d+'</div></div>'
    document.getElementById('g').appendChild(el); return el.querySelector('canvas').getContext('2d')
  })
  let col=C0+0.5, dir=1, dist=0, v=0, evAgo=9, t0=performance.now(), last=t0, pause=0
  function frame(now){
    const dt=Math.min(0.05,(now-last)/1000); last=now
    const t=(now-t0)/1000
    if(pause>0){ pause-=dt; v=0 }
    else {
      v=TILES_PER_S
      col+=dir*v*dt; dist+=v*dt
      if(col>C0+VC-1.2||col<C0+0.8){ dir*=-1; pause=0.9; evAgo=0 }   // stop + turn = an event
    }
    evAgo+=dt
    cvs.forEach((g,i)=>{ const geo=drawBoard(g,PW,PH); walker(g,spr,geo,col,VARIANTS[i][2](dist,v,evAgo,t)) })
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
})()
</script>`
writeFileSync(join(HERE, 'WALK-CALM.html'), live)

/* ---------- the measurement: head height vs time, 1.5 s at real speed ---------- */
const trace = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#F0F0F0}
 h1{font-size:21px;letter-spacing:.1em}
 .s{color:#858585;font-size:12.5px;margin:5px 0 16px}
 .row{background:#161A23;border:1px solid #FFFFFF14;border-radius:8px;padding:10px 12px;margin-bottom:10px}
 .row.ctrl{border-color:#FF4135}
 .n{color:#FFC83D;font-family:Consolas,monospace;font-size:13px;font-weight:700}
 .g{color:#98A1B3;font-size:11.5px;margin:3px 0 6px}
 .m{font-family:Consolas,monospace;font-size:12px;margin-top:5px}
 .ok{color:#A3E635}.bad{color:#FF4135}
 canvas{display:block;background:#10131a;border-radius:4px}
</style>
<h1>HOW MUCH DOES THE HEAD ACTUALLY MOVE?</h1>
<div class="s">Vertical head position over 1.5 seconds of continuous walking at ${TILES_PER_S.toFixed(2)} tiles/s. Flat line = nothing to feel.</div>
<div id="g"></div>
<script>${body}
const GW=900, GH=90, SECS=1.5
;(async()=>{
  const HP = 78   // sprite height in px at the real panel size, for turning fractions into px
  VARIANTS.forEach(([n,d,fn],i)=>{
    const row=document.createElement('div'); row.className='row'+(i===5?' ctrl':'')
    row.innerHTML='<div class="n">'+n+'</div><div class="g">'+d+'</div><canvas width="'+GW+'" height="'+GH+'"></canvas><div class="m"></div>'
    document.getElementById('g').appendChild(row)
    const g=row.querySelector('canvas').getContext('2d')
    const N=1400, ys=[]
    for(let k=0;k<N;k++){
      const t=k/N*SECS, dist=TILES_PER_S*t
      ys.push(fn(dist, TILES_PER_S, 9, t).lift*HP)
    }
    const max=Math.max(...ys), min=Math.min(...ys), span=max-min
    // count zero-crossings of the derivative => oscillations per second
    let turns=0
    for(let k=2;k<N;k++){ const a=ys[k-1]-ys[k-2], b=ys[k]-ys[k-1]; if(a>0&&b<=0) turns++ }
    const hz=turns/SECS
    g.strokeStyle='#2a2f3a'; g.lineWidth=1
    g.beginPath(); g.moveTo(0,GH-8); g.lineTo(GW,GH-8); g.stroke()
    g.strokeStyle = hz>8 ? '#FF4135' : '#A3E635'; g.lineWidth=1.6; g.beginPath()
    ys.forEach((y,k)=>{ const X=k/N*GW, Y=GH-8-(y/14)*(GH-20); k?g.lineTo(X,Y):g.moveTo(X,Y) })
    g.stroke()
    row.querySelector('.m').innerHTML =
      '<span class="'+(span<3?'ok':'bad')+'">head travel '+span.toFixed(1)+' px</span> · ' +
      '<span class="'+(hz<8?'ok':'bad')+'">'+hz.toFixed(1)+' oscillations/s</span>'
  })
  window.__done=true
})()
</script>`
writeFileSync(join(HERE, '_trace.html'), trace)

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 990, height: 900, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_trace.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 60000 })
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 990, height: Math.ceil(h) + 24, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'WALK-TRACE.png'), fullPage: true })
await br.close()
console.log('WALK-TRACE.png + WALK-CALM.html written · real speed', TILES_PER_S.toFixed(2), 'tiles/s')
