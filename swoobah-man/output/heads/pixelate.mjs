/* PIXELATE — turn the generated heads into TRUE pixel art.
 *
 * Tim: "the face looks just cut out not a cute animation can you make pixelart
 * instead of them?" Right on both counts. A photoreal head at 39px is a photo
 * that has been shrunk — it reads as a cut-out because that is what it is, and
 * its detail lives at a spatial frequency the screen cannot show. Pixel art is
 * authored FOR that size, and at ~20x20 a one-pixel ear move is a large visible
 * change, which is why pixel art animates and a cut-out cannot.
 *
 * This DERIVES the pixel art from the generated sheets rather than generating new
 * art, so the cast stays on-model by construction and costs nothing:
 *   key -> slice -> box-downsample to N x N -> median-cut palette -> alpha threshold
 *
 * Emits PIXEL-LAB.png (resolution bake-off + side-by-side vs the cut-out) and
 * PIXEL.html (the six ear poses cycling live).
 * Usage: node output/heads/pixelate.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const png = f => 'data:image/png;base64,' + readFileSync(join(HERE, f)).toString('base64')
const SHEETS = {
  rabbit: { uri: png('rabbit-sheet.png'), key: 'green' },
  fox:    { uri: png('fox-sheet.png'),    key: 'green' },
  ginger: { uri: png('ginger-sheet.png'), key: 'green' },
  tiger:  { uri: png('tiger-sheet.png'),  key: 'green' },
  black:  { uri: png('black-sheet.png'),  key: 'green' },
  lizard: { uri: png('lizard-sheet.png'), key: 'magenta' },
}

const body = `
const SHEETS = ${JSON.stringify(SHEETS)}
const NAMES = ['rabbit','fox','ginger','tiger','black','lizard']
const POSE_NAMES = ['UP','FLAT','NEUTRAL','PLAYFUL','TILT','FORWARD']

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
function sliceSheet(img, kind){
  const CW=img.width/3, CH=img.height/2, out=[]
  for(let r=0;r<2;r++) for(let c=0;c<3;c++){
    const cut=document.createElement('canvas'); cut.width=Math.round(CW); cut.height=Math.round(CH)
    cut.getContext('2d').drawImage(img, c*CW, r*CH, CW, CH, 0,0, cut.width, cut.height)
    const full=keyOut(cut,kind); if(!full){out.push(null); continue}
    const hh=Math.round(full.height*0.82)
    const top=document.createElement('canvas'); top.width=full.width; top.height=hh
    top.getContext('2d').drawImage(full,0,0,full.width,hh,0,0,full.width,hh)
    out.push(keyOut(top,kind)||top)
  }
  return out
}

/* ---- median cut: K representative colours from the opaque pixels ---- */
function medianCut(pix, K){
  let boxes=[pix]
  while(boxes.length<K){
    let bi=0,bs=-1
    boxes.forEach((b,i)=>{ if(b.length<2) return
      let mn=[255,255,255], mx=[0,0,0]
      for(const c of b) for(let k=0;k<3;k++){ if(c[k]<mn[k])mn[k]=c[k]; if(c[k]>mx[k])mx[k]=c[k] }
      const s=Math.max(mx[0]-mn[0], mx[1]-mn[1], mx[2]-mn[2])
      if(s>bs){bs=s;bi=i} })
    if(bs<=0) break
    const b=boxes[bi]
    let mn=[255,255,255], mx=[0,0,0]
    for(const c of b) for(let k=0;k<3;k++){ if(c[k]<mn[k])mn[k]=c[k]; if(c[k]>mx[k])mx[k]=c[k] }
    const ax=[0,1,2].reduce((a,k)=> (mx[k]-mn[k])>(mx[a]-mn[a])?k:a, 0)
    b.sort((p,q)=>p[ax]-q[ax])
    const mid=b.length>>1
    boxes.splice(bi,1,b.slice(0,mid),b.slice(mid))
  }
  return boxes.filter(b=>b.length).map(b=>{
    const s=[0,0,0]; for(const c of b) for(let k=0;k<3;k++) s[k]+=c[k]
    return [Math.round(s[0]/b.length), Math.round(s[1]/b.length), Math.round(s[2]/b.length)]
  })
}
const near=(pal,r,g,b)=>{ let bi=0,bd=1e9
  for(let i=0;i<pal.length;i++){ const p=pal[i]
    const d=(p[0]-r)**2*0.3+(p[1]-g)**2*0.59+(p[2]-b)**2*0.11
    if(d<bd){bd=d;bi=i} }
  return pal[bi] }

/* ---- the conversion ---- */
function pixelate(head, N, K){
  const s=Math.min(N/head.width, N/head.height)
  const w=Math.max(1,Math.round(head.width*s)), h=Math.max(1,Math.round(head.height*s))
  const c=document.createElement('canvas'); c.width=N; c.height=N
  const g=c.getContext('2d'); g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high'
  g.drawImage(head, Math.round((N-w)/2), N-h, w, h)            // bottom-aligned: sprites stand on a floor
  const d=g.getImageData(0,0,N,N), p=d.data
  const opaque=[]
  for(let i=0;i<p.length;i+=4) if(p[i+3]>128) opaque.push([p[i],p[i+1],p[i+2]])
  if(!opaque.length) return c
  const pal=medianCut(opaque,K)
  for(let i=0;i<p.length;i+=4){
    if(p[i+3]<=128){ p[i+3]=0; continue }                       // hard alpha — no soft edges in pixel art
    p[i+3]=255
    const q=near(pal,p[i],p[i+1],p[i+2]); p[i]=q[0]; p[i+1]=q[1]; p[i+2]=q[2]
  }
  g.putImageData(d,0,0)
  return c
}
function blit(host, src, scale, lab){
  const cv=document.createElement('canvas'); cv.width=src.width*scale; cv.height=src.height*scale
  const g=cv.getContext('2d'); g.imageSmoothingEnabled=false
  g.drawImage(src,0,0,cv.width,cv.height)
  const cell=document.createElement('div'); cell.className='cell'; cell.appendChild(cv)
  if(lab!==undefined){ const l=document.createElement('div'); l.className='lab'; l.textContent=lab; cell.appendChild(l) }
  host.appendChild(cell); return cv
}
async function load(s){const i=new Image();i.src=s;await i.decode();return i}
async function buildHeads(){ const H={}
  for(const k of NAMES) H[k]=sliceSheet(await load(SHEETS[k].uri), SHEETS[k].key)
  return H }
`

const lab = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#F0F0F0}
 h1{font-size:22px;letter-spacing:.1em}
 .s{color:#858585;font-size:12.5px;margin:5px 0 18px;line-height:1.6}
 h2{font-size:12.5px;color:#FFC83D;font-family:Consolas,monospace;margin-bottom:8px}
 .box{background:#161A23;border:1px solid #FFFFFF14;border-radius:9px;padding:12px 14px;margin-bottom:12px}
 .fr{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
 .cell{text-align:center}
 canvas{display:block;background:#1b1510;border-radius:3px;image-rendering:pixelated}
 .lab{color:#6d6d7a;font-family:Consolas,monospace;font-size:9.5px;margin-top:3px}
</style>
<h1>PIXEL ART, DERIVED FROM THE SAME SHEETS</h1>
<div class="s">Key &rarr; slice &rarr; box-downsample &rarr; median-cut palette &rarr; hard alpha. No new generation, so the cast stays on-model.<br>
The board draws a head at <b>39px</b>, so a 20x20 sprite runs at roughly 2x — one authored pixel is two screen pixels, and a 1px ear move is a real, visible beat.</div>
<div id="g"></div>
<script>${body}
;(async()=>{
  const H = await buildHeads()
  const host = document.getElementById('g')
  const box=(t)=>{ const b=document.createElement('div'); b.className='box'
    b.innerHTML='<h2>'+t+'</h2><div class="fr"></div>'; host.appendChild(b); return b.querySelector('.fr') }

  // 1. resolution bake-off on the rabbit
  for (const [N,K] of [[16,10],[20,12],[24,14],[28,16]]) {
    const fr=box('NATIVE '+N+'x'+N+', '+K+' COLOURS — magnified 8x, then true size')
    ;(H.rabbit||[]).forEach((hd,i)=>{ if(hd) blit(fr, pixelate(hd,N,K), 8, POSE_NAMES[i]) })
    const sp=document.createElement('div'); sp.style.width='18px'; fr.appendChild(sp)
    ;(H.rabbit||[]).forEach((hd,i)=>{ if(hd) blit(fr, pixelate(hd,N,K), 2, '2x') })
  }

  // 2. the whole cast at the chosen resolution
  const fr2=box('THE CAST — 20x20, magnified 8x')
  NAMES.forEach(n=>{ const hd=H[n]&&H[n][0]; if(hd) blit(fr2, pixelate(hd,20,12), 8, n) })
  const fr3=box('THE SAME CAST AT TRUE IN-GAME SIZE (2x = 40px)')
  NAMES.forEach(n=>{ const hd=H[n]&&H[n][0]; if(hd) blit(fr3, pixelate(hd,20,12), 2, n) })

  // 3. side by side against the cut-out it replaces
  const fr4=box('CUT-OUT vs PIXEL, both at 40px — the comparison that matters')
  NAMES.forEach(n=>{
    const hd=H[n]&&H[n][0]; if(!hd) return
    const w=Math.round(40*(hd.width/hd.height))
    const cv=document.createElement('canvas'); cv.width=w; cv.height=40
    const g=cv.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(hd,0,0,w,40)
    const cell=document.createElement('div'); cell.className='cell'; cell.appendChild(cv)
    const l=document.createElement('div'); l.className='lab'; l.textContent=n+' cut-out'; cell.appendChild(l)
    fr4.appendChild(cell)
    blit(fr4, pixelate(hd,20,12), 2, n+' pixel')
  })
  window.__done=true
})()
</script>`
writeFileSync(join(HERE, '_pix.html'), lab)

const live = `<!doctype html><meta charset="utf-8"><title>Swoobah pixel cast</title><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:26px;color:#F0F0F0}
 h1{font-size:20px;letter-spacing:.1em}
 .s{color:#858585;font-size:12.5px;margin:6px 0 18px}
 .fr{display:flex;gap:20px;align-items:flex-end}
 canvas{display:block;background:#1b1510;border-radius:4px;image-rendering:pixelated}
 .lab{color:#6d6d7a;font-family:Consolas,monospace;font-size:11px;margin-top:5px;text-align:center}
</style>
<h1>THE EAR STATES, CYCLING</h1>
<div class="s">20x20 native, 8x. Each change is one authored frame — this is what a cut-out cannot do.</div>
<div class="fr" id="g"></div>
<script>${body}
;(async()=>{
  const H=await buildHeads()
  const host=document.getElementById('g')
  const ctxs=NAMES.map(n=>{
    const frames=(H[n]||[]).filter(Boolean).map(hd=>pixelate(hd,20,12))
    const cv=document.createElement('canvas'); cv.width=160; cv.height=160
    const g=cv.getContext('2d'); g.imageSmoothingEnabled=false
    const wrap=document.createElement('div'); wrap.appendChild(cv)
    const l=document.createElement('div'); l.className='lab'; l.textContent=n; wrap.appendChild(l)
    host.appendChild(wrap); return {g,frames,cv}
  })
  let i=0
  setInterval(()=>{ i++
    ctxs.forEach(({g,frames,cv})=>{ if(!frames.length) return
      g.clearRect(0,0,cv.width,cv.height)
      g.drawImage(frames[i%frames.length],0,0,cv.width,cv.height) })
  }, 420)
})()
</script>`
writeFileSync(join(HERE, 'PIXEL.html'), live)

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 1500, height: 1000, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_pix.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 90000 })
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1500, height: Math.ceil(h) + 24, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'PIXEL-LAB.png'), fullPage: true })
await br.close()
console.log('PIXEL-LAB.png + PIXEL.html written')
