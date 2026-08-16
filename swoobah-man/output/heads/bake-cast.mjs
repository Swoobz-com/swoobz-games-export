/* BAKE-CAST — write js/castsheet.js: the 24x24 pixel cast as a data-URI atlas.
 *
 * A data URI for exactly the reason js/coinsheet.js is one: this game is opened by
 * double-clicking index.html, and a file:// <img> TAINTS the canvas, which kills
 * every getImageData instrument in the QA harness.
 *
 * Atlas layout: 6 characters (rows) x 6 poses (cols), 24x24 cells, 144x144 total.
 *   rows  : rabbit fox ginger tiger black lizard
 *   cols  : UP FLAT NEUTRAL PLAYFUL TILT FORWARD
 * Usage: node output/heads/bake-cast.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const GAME = join(HERE, '..', '..')
const png = f => 'data:image/png;base64,' + readFileSync(join(HERE, f)).toString('base64')
const SHEETS = {
  rabbit: { uri: png('rabbit-sheet.png'), key: 'green' },
  fox:    { uri: png('fox-sheet.png'),    key: 'green' },
  ginger: { uri: png('ginger-sheet.png'), key: 'green' },
  tiger:  { uri: png('tiger-sheet.png'),  key: 'green' },
  black:  { uri: png('black-sheet.png'),  key: 'green' },
  lizard: { uri: png('lizard-sheet.png'), key: 'magenta' },
}
const CELL = 24, POSES = 6

const html = `<!doctype html><meta charset="utf-8"><script>
const SHEETS = ${JSON.stringify(SHEETS)}
const NAMES = ['rabbit','fox','ginger','tiger','black','lizard']
const CELL = ${CELL}, POSES = ${POSES}
function keyOut(src, kind){
  const w=src.width,h=src.height
  const k=document.createElement('canvas'); k.width=w; k.height=h
  const x=k.getContext('2d'); x.drawImage(src,0,0)
  const d=x.getImageData(0,0,w,h), p=d.data
  const green=i=>(p[i+1]-p[i]>4)&&(p[i+1]-p[i+2]>10)
  const mag=i=>(p[i]-p[i+1]>22)&&(p[i+2]-p[i+1]>22)
  const gut=i=>p[i]>232&&p[i+1]>232&&p[i+2]>232
  const isBg=i=>(kind==='magenta'?mag(i):green(i))||gut(i)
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
function slice(img,kind){ const CW=img.width/3, CH=img.height/2, o=[]
  for(let r=0;r<2;r++)for(let c=0;c<3;c++){
    const cut=document.createElement('canvas'); cut.width=Math.round(CW); cut.height=Math.round(CH)
    cut.getContext('2d').drawImage(img,c*CW,r*CH,CW,CH,0,0,cut.width,cut.height)
    const f=keyOut(cut,kind); if(!f){o.push(null);continue}
    const hh=Math.round(f.height*0.82)
    const t=document.createElement('canvas'); t.width=f.width; t.height=hh
    t.getContext('2d').drawImage(f,0,0,f.width,hh,0,0,f.width,hh)
    o.push(keyOut(t,kind)||t) }
  return o }
function medianCut(pix,K){ let boxes=[pix]
  while(boxes.length<K){ let bi=0,bs=-1
    boxes.forEach((b,i)=>{ if(b.length<2)return
      let mn=[255,255,255],mx=[0,0,0]
      for(const c of b)for(let k=0;k<3;k++){if(c[k]<mn[k])mn[k]=c[k];if(c[k]>mx[k])mx[k]=c[k]}
      const s=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]); if(s>bs){bs=s;bi=i} })
    if(bs<=0)break
    const b=boxes[bi]; let mn=[255,255,255],mx=[0,0,0]
    for(const c of b)for(let k=0;k<3;k++){if(c[k]<mn[k])mn[k]=c[k];if(c[k]>mx[k])mx[k]=c[k]}
    const ax=[0,1,2].reduce((a,k)=>(mx[k]-mn[k])>(mx[a]-mn[a])?k:a,0)
    b.sort((p,q)=>p[ax]-q[ax]); const m=b.length>>1
    boxes.splice(bi,1,b.slice(0,m),b.slice(m)) }
  return boxes.filter(b=>b.length).map(b=>{ const s=[0,0,0]
    for(const c of b)for(let k=0;k<3;k++)s[k]+=c[k]
    return [Math.round(s[0]/b.length),Math.round(s[1]/b.length),Math.round(s[2]/b.length)] }) }
const near=(pal,r,g,b)=>{let bi=0,bd=1e9
  for(let i=0;i<pal.length;i++){const p=pal[i]
    const d=(p[0]-r)**2*0.3+(p[1]-g)**2*0.59+(p[2]-b)**2*0.11; if(d<bd){bd=d;bi=i}}
  return pal[bi]}
function pixelate(head,N,K){
  const s=Math.min(N/head.width,N/head.height)
  const w=Math.max(1,Math.round(head.width*s)), h=Math.max(1,Math.round(head.height*s))
  const c=document.createElement('canvas'); c.width=N; c.height=N
  const g=c.getContext('2d'); g.imageSmoothingQuality='high'
  g.drawImage(head,Math.round((N-w)/2),N-h,w,h)
  const d=g.getImageData(0,0,N,N),p=d.data,op=[]
  for(let i=0;i<p.length;i+=4) if(p[i+3]>128) op.push([p[i],p[i+1],p[i+2]])
  if(!op.length) return c
  const pal=medianCut(op,K)
  for(let i=0;i<p.length;i+=4){ if(p[i+3]<=128){p[i+3]=0;continue}
    p[i+3]=255; const q=near(pal,p[i],p[i+1],p[i+2]); p[i]=q[0];p[i+1]=q[1];p[i+2]=q[2] }
  g.putImageData(d,0,0); return c }
async function load(s){const i=new Image();i.src=s;await i.decode();return i}
;(async()=>{
  const atlas=document.createElement('canvas')
  atlas.width=CELL*POSES; atlas.height=CELL*NAMES.length
  const ag=atlas.getContext('2d'); ag.imageSmoothingEnabled=false
  const report=[]
  for(let r=0;r<NAMES.length;r++){
    const set=slice(await load(SHEETS[NAMES[r]].uri), SHEETS[NAMES[r]].key)
    let ok=0
    for(let c=0;c<POSES;c++){ const hd=set[c]; if(!hd) continue
      ag.drawImage(pixelate(hd,CELL,14), c*CELL, r*CELL); ok++ }
    report.push(NAMES[r]+':'+ok+'/'+POSES)
  }
  window.__uri = atlas.toDataURL('image/png')
  window.__report = report
  window.__done = true
})()
</script>`
writeFileSync(join(HERE, '_bake.html'), html)

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.goto('file://' + join(HERE, '_bake.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 90000 })
const uri = await pg.evaluate(() => window.__uri)
const report = await pg.evaluate(() => window.__report)
await br.close()

const out = `/* GENERATED by output/heads/bake-cast.mjs — DO NOT HAND-EDIT.
 *
 * The pixel cast as ONE data-URI atlas. A data URI for the same reason
 * js/coinsheet.js is one: this game is opened by double-clicking index.html, and
 * a file:// <img> taints the canvas, which kills every getImageData instrument in
 * the QA harness.
 *
 * Atlas: ${CELL}px cells, ${POSES} poses across, ${'6'} characters down.
 *   rows  0..5 : rabbit fox ginger tiger black lizard
 *   cols  0..5 : UP FLAT NEUTRAL PLAYFUL TILT FORWARD
 * Source: six seedream_v4_5 pose sheets (output/heads/*-sheet.png), keyed, sliced,
 * box-downsampled and median-cut to 14 colours with HARD alpha.
 */
(function (root) {
  'use strict';
  var CAST = {
    CELL: ${CELL},
    POSES: ${POSES},
    ROWS: ['rabbit', 'fox', 'ginger', 'tiger', 'black', 'lizard'],
    POSE: { UP: 0, FLAT: 1, NEUTRAL: 2, PLAYFUL: 3, TILT: 4, FORWARD: 5 },
    src: '${uri}'
  };
  root.SwoobahCast = CAST;
  if (typeof module !== 'undefined' && module.exports) module.exports = CAST;
}(typeof globalThis !== 'undefined' ? globalThis : this));
`
writeFileSync(join(GAME, 'js', 'castsheet.js'), out)
console.log('js/castsheet.js written ·', report.join(' '), '· atlas bytes', uri.length)
