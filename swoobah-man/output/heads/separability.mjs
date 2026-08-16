/* SEPARABILITY — which crew members can a player actually tell apart at 39px?
 *
 * The crew wears ONE uniform: same orange beanie, same orange wayfarers, same
 * cream hoodie. So at sprite size a character is identified by exactly two things:
 *   1. the SHAPE of its head and ears (silhouette)
 *   2. the VALUE of its fur (luminance)
 * Everything else is common to all of them and therefore carries no information.
 *
 * This measures both, over all 16 renders, before any more credits are spent —
 * because the repo has already lost one round to "the hunters look alike", and a
 * collision found here costs nothing while one found after five generations costs
 * five credits and a rebuild.
 *
 * Usage: node output/heads/separability.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const CREW = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman'

const files = readdirSync(CREW).filter(f => /\.jpg$/i.test(f) && f !== 'map.jpg').sort()
if (files.length !== 16) console.log('NOTE: expected 16 crew renders, found', files.length)
const IMGS = files.map(f => ({
  name: f.replace(/^photo_2026-05-11_/, '').replace(/\.jpg$/, ''),
  uri: 'data:image/jpeg;base64,' + readFileSync(join(CREW, f)).toString('base64'),
}))

const HEAD_H = (380 / 13) * 1.35     // 39.5px, the real in-game head height

const html = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#F0F0F0}
 h1{font-size:21px;letter-spacing:.1em}
 .s{color:#858585;font-size:12.5px;margin:5px 0 16px;line-height:1.6}
 h2{font-size:13px;color:#FFC83D;font-family:Consolas,monospace;margin:16px 0 8px}
 .box{background:#161A23;border:1px solid #FFFFFF14;border-radius:9px;padding:12px 14px;margin-bottom:12px}
 .fr{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}
 .cell{text-align:center}
 canvas{display:block;background:#1b1510;border-radius:3px}
 .lab{color:#6d6d7a;font-family:Consolas,monospace;font-size:9px;margin-top:3px}
 table{border-collapse:collapse;font-family:Consolas,monospace;font-size:11px;margin-top:6px}
 td,th{padding:3px 6px;text-align:center;border:1px solid #23262f}
 th{color:#98A1B3;font-weight:600}
 .hi{background:#3a1414;color:#FF7A70}
 .mid{background:#3a3014;color:#FFC83D}
 .lo{color:#5A5A5A}
 .m{font-family:Consolas,monospace;font-size:12px;color:#98A1B3;line-height:1.8;margin-top:8px}
 .ok{color:#A3E635}.bad{color:#FF4135}
</style>
<h1>WHO CAN YOU TELL APART AT 39px?</h1>
<div class="s">The crew shares one uniform, so only two channels carry identity at sprite size: <b>head/ear SHAPE</b> and <b>fur VALUE</b>.<br>
Shape similarity is IoU of the bottom-aligned silhouettes. Two characters above 0.90 are the same shape to a player.</div>
<div id="g"></div>
<script>
const IMGS = ${JSON.stringify(IMGS)}
const HEAD_H = ${HEAD_H}
const NORM = 96      // silhouettes normalised into a NORM x NORM box before comparing

function keyBlue(src){
  const w=src.width,h=src.height
  const k=document.createElement('canvas'); k.width=w; k.height=h
  const x=k.getContext('2d'); x.drawImage(src,0,0)
  const d=x.getImageData(0,0,w,h), p=d.data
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
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){if(p[(r*w+c)*4+3]>10){if(c<x0)x0=c;if(c>x1)x1=c;if(r<y0)y0=r;if(r>y1)y1=r}}
  if(x1<x0) return null
  const t=document.createElement('canvas'); t.width=x1-x0+1; t.height=y1-y0+1
  t.getContext('2d').drawImage(k,x0,y0,t.width,t.height,0,0,t.width,t.height)
  return t
}
/* head = top 45% of the body ink, re-trimmed horizontally */
function headOf(body){
  const hh=Math.round(body.height*0.45)
  const c=document.createElement('canvas'); c.width=body.width; c.height=hh
  c.getContext('2d').drawImage(body,0,0,body.width,hh,0,0,body.width,hh)
  const g=c.getContext('2d'), p=g.getImageData(0,0,c.width,hh).data
  let x0=c.width,x1=0
  for(let r=0;r<hh;r++)for(let x=0;x<c.width;x++){ if(p[(r*c.width+x)*4+3]>10){ if(x<x0)x0=x; if(x>x1)x1=x } }
  const t=document.createElement('canvas'); t.width=x1-x0+1; t.height=hh
  t.getContext('2d').drawImage(c,x0,0,t.width,hh,0,0,t.width,hh)
  return t
}
/* normalised, BOTTOM-ALIGNED binary mask — bottom-aligned because sprites stand on a floor */
function mask(head){
  const s=Math.min(NORM/head.width, NORM/head.height)
  const w=Math.round(head.width*s), h=Math.round(head.height*s)
  const c=document.createElement('canvas'); c.width=NORM; c.height=NORM
  const g=c.getContext('2d'); g.imageSmoothingQuality='high'
  g.drawImage(head, (NORM-w)/2, NORM-h, w, h)
  const p=g.getImageData(0,0,NORM,NORM).data
  const m=new Uint8Array(NORM*NORM)
  for(let i=0;i<m.length;i++) m[i]= p[i*4+3]>110 ? 1 : 0
  return m
}
function iou(a,b){ let i=0,u=0; for(let k=0;k<a.length;k++){ if(a[k]|b[k]){u++; if(a[k]&b[k])i++} } return u? i/u : 0 }

/* fur value: mean luminance of pixels that are NOT the uniform.
   the uniform is orange (r>>b) or near-white; everything else is the animal. */
function furValue(head){
  const g=head.getContext('2d'), p=g.getImageData(0,0,head.width,head.height).data
  let sum=0,n=0
  for(let i=0;i<p.length;i+=4){
    if(p[i+3]<180) continue
    const r=p[i],gr=p[i+1],b=p[i+2]
    const orange = (r-b>55) && r>120
    const white  = r>205&&gr>205&&b>195
    if(orange||white) continue
    sum += 0.2126*r + 0.7152*gr + 0.0722*b; n++
  }
  return n? sum/n : NaN
}

async function load(s){const i=new Image();i.src=s;await i.decode();return i}
;(async()=>{
  const host=document.getElementById('g')
  const rec=[]
  for (const it of IMGS){
    const body=keyBlue(await load(it.uri)); if(!body) continue
    const head=headOf(body)
    rec.push({ name:it.name, head, mask:mask(head), fur:furValue(head) })
  }

  // ---- row: every head at real size, and as silhouette
  for (const [title, sil] of [['ALL 16 HEADS AT 39px', false], ['THE SAME, SILHOUETTE ONLY', true]]) {
    const b=document.createElement('div'); b.className='box'
    b.innerHTML='<h2>'+title+'</h2><div class="fr"></div>'
    host.appendChild(b); const fr=b.querySelector('.fr')
    rec.forEach((r,i)=>{
      const w=Math.round(HEAD_H*(r.head.width/r.head.height))
      const cv=document.createElement('canvas'); cv.width=w+6; cv.height=Math.round(HEAD_H)+6
      const g=cv.getContext('2d'); g.imageSmoothingQuality='high'
      g.fillStyle='#1b1510'; g.fillRect(0,0,cv.width,cv.height)
      if(sil){
        const t=document.createElement('canvas'); t.width=r.head.width; t.height=r.head.height
        const tg=t.getContext('2d'); tg.drawImage(r.head,0,0)
        const d=tg.getImageData(0,0,t.width,t.height), p=d.data
        for(let k=0;k<p.length;k+=4){ if(p[k+3]>110){p[k]=240;p[k+1]=240;p[k+2]=245;p[k+3]=255} else p[k+3]=0 }
        tg.putImageData(d,0,0); g.drawImage(t,3,3,w,Math.round(HEAD_H))
      } else g.drawImage(r.head,3,3,w,Math.round(HEAD_H))
      const cell=document.createElement('div'); cell.className='cell'
      cell.appendChild(cv)
      const l=document.createElement('div'); l.className='lab'; l.textContent=(i+1)+' '+r.name
      cell.appendChild(l); fr.appendChild(cell)
    })
  }

  // ---- IoU matrix
  const b=document.createElement('div'); b.className='box'
  let t='<h2>SHAPE COLLISION — IoU of bottom-aligned silhouettes</h2><table><tr><th></th>'
  rec.forEach((r,i)=> t+='<th>'+(i+1)+'</th>')
  t+='</tr>'
  const pairs=[]
  rec.forEach((a,i)=>{
    t+='<tr><th>'+(i+1)+' '+a.name+'</th>'
    rec.forEach((c,j)=>{
      if(i===j){ t+='<td class="lo">—</td>'; return }
      const v=iou(a.mask,c.mask)
      if(i<j) pairs.push({i,j,v,a:a.name,b:c.name})
      const cls = v>0.90?'hi' : v>0.82?'mid':'lo'
      t+='<td class="'+cls+'">'+v.toFixed(2)+'</td>'
    })
    t+='</tr>'
  })
  t+='</table>'
  pairs.sort((x,y)=>y.v-x.v)
  t+='<div class="m"><b>Worst collisions:</b><br>'+pairs.slice(0,8).map(p=>
    '<span class="'+(p.v>0.90?'bad':'ok')+'">'+p.v.toFixed(3)+'</span> &nbsp; '+(p.i+1)+' '+p.a+'  vs  '+(p.j+1)+' '+p.b).join('<br>')+'</div>'
  t+='<div class="m"><b>Fur value (luminance of non-uniform pixels, 0-255):</b><br>'+
     rec.map((r,i)=>(i+1)+' '+r.name+' = '+(isNaN(r.fur)?'n/a':r.fur.toFixed(0))).join(' &nbsp;·&nbsp; ')+'</div>'
  b.innerHTML=t
  host.appendChild(b)
  window.__rec = rec.map(r=>({name:r.name, fur:r.fur}))
  window.__pairs = pairs.slice(0,12)
  window.__done=true
})()
</script>`

writeFileSync(join(HERE, '_sep.html'), html)
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 1500, height: 1000, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_sep.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 90000 })
const pairs = await pg.evaluate(() => window.__pairs)
const furs = await pg.evaluate(() => window.__rec)
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1500, height: Math.ceil(h) + 24, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'SEPARABILITY.png'), fullPage: true })
await br.close()
console.log('SEPARABILITY.png written\n')
console.log('WORST SHAPE COLLISIONS'); console.table(pairs.map(p => ({ iou: +p.v.toFixed(3), a: p.a, b: p.b })))
console.log('FUR VALUE'); console.table(furs.map(f => ({ name: f.name, fur: Math.round(f.fur) })))
