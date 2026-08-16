/* HEADCHECK — does the generated sheet survive the only size that matters?
 *
 * Slices the 3x2 sheet, drops the torso, keys the green, and shows every pose at
 * the REAL in-game head size (39.5px, camera 2 at a 380px panel) — plus a pure
 * SILHOUETTE row, because the whole design rests on "the ear pose is readable
 * from the outline alone". If a pose is not distinguishable in the silhouette row
 * it cannot carry state at sprite size, however charming it is at 4K.
 *
 * Usage: node output/heads/headcheck.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const GAME = join(HERE, '..', '..')

const tbl = readFileSync(join(GAME, 'js', 'tables.js'), 'utf8')
const TILE_PX = parseInt(tbl.match(/var TILE\s*=\s*(\d+)/)[1], 10)
const HEAD_H = (380 / 13) * 1.35        // camera 2: panel 380 / 13 cols, head at 1.35 tiles

const sheet = 'data:image/png;base64,' + readFileSync(join(HERE, 'rabbit-sheet.png')).toString('base64')

const POSES = ['1 ears UP', '2 ears OUT', '3 ears DOWN', '4 tilt + flop', '5 tilt + up', '6 forward']

const html = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:24px;color:#F0F0F0}
 h1{font-size:21px;letter-spacing:.1em}
 .s{color:#858585;font-size:12.5px;margin:5px 0 18px;line-height:1.6}
 h2{font-size:13px;color:#FFC83D;font-family:Consolas,monospace;margin:18px 0 8px}
 .fr{display:flex;gap:10px;align-items:flex-end}
 .cell{text-align:center}
 canvas{display:block;border-radius:4px}
 .lab{color:#6d6d7a;font-family:Consolas,monospace;font-size:10px;margin-top:4px}
 .box{background:#161A23;border:1px solid #FFFFFF14;border-radius:9px;padding:12px 14px;margin-bottom:12px}
 .m{font-family:Consolas,monospace;font-size:11.5px;color:#98A1B3;margin-top:8px}
 .ok{color:#A3E635}.bad{color:#FF4135}
</style>
<h1>DOES THE SHEET SURVIVE 39px?</h1>
<div class="s">Sliced 3x2, torso dropped, green keyed. Real in-game head height is <b>${HEAD_H.toFixed(1)}px</b>.<br>
The silhouette row is the real test: ear pose has to be readable from the outline alone to carry state at sprite size.</div>
<div id="g"></div>
<script>
const SHEET = ${JSON.stringify(sheet)}
const HEAD_H = ${HEAD_H}
const POSES = ${JSON.stringify(POSES)}

/* Key the backdrop. TWO things are background here, which the first pass missed:
   the chroma green AND the white gutter the model drew between cells despite the
   negative block. White is not green, so a green-only key left the gutter in and
   every sprite trimmed to the full cell — which is why row A was all scalp.
   Both are removed, but ONLY where connected to the border, so the cream fur and
   the white beanie stripes inside the character are never touched. */
function keyGreen(src){
  const w=src.width, h=src.height
  const k=document.createElement('canvas'); k.width=w; k.height=h
  const x=k.getContext('2d'); x.drawImage(src,0,0)
  const d=x.getImageData(0,0,w,h), p=d.data
  const isGreen=(i)=> (p[i+1]-p[i] > 4) && (p[i+1]-p[i+2] > 10)   // pale top-left corner is yellow-green: g-r is tiny, g-b is not
  const isGutter=(i)=> p[i] > 232 && p[i+1] > 232 && p[i+2] > 232   // near-white paper
  const isBg=(i)=> isGreen(i) || isGutter(i)
  const seen=new Uint8Array(w*h), st=[]
  for(let c=0;c<w;c++){st.push(c);st.push((h-1)*w+c)}
  for(let r=0;r<h;r++){st.push(r*w);st.push(r*w+w-1)}
  while(st.length){const q=st.pop(); if(seen[q])continue; seen[q]=1
    const i=q*4; if(!isBg(i))continue; p[i+3]=0
    const c=q%w,r=(q-c)/w
    if(c>0)st.push(q-1); if(c<w-1)st.push(q+1); if(r>0)st.push(q-w); if(r<h-1)st.push(q+w)}
  x.putImageData(d,0,0)
  // trim to ink
  let x0=w,y0=h,x1=0,y1=0
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){if(p[(r*w+c)*4+3]>10){if(c<x0)x0=c;if(c>x1)x1=c;if(r<y0)y0=r;if(r>y1)y1=r}}
  if(x1<x0) return null
  const t=document.createElement('canvas'); t.width=x1-x0+1; t.height=y1-y0+1
  t.getContext('2d').drawImage(k,x0,y0,t.width,t.height,0,0,t.width,t.height)
  return t
}

function silhouette(spr){
  const t=document.createElement('canvas'); t.width=spr.width; t.height=spr.height
  const g=t.getContext('2d'); g.drawImage(spr,0,0)
  const d=g.getImageData(0,0,t.width,t.height), p=d.data
  for(let i=0;i<p.length;i+=4){ if(p[i+3]>90){p[i]=240;p[i+1]=240;p[i+2]=245;p[i+3]=255} else p[i+3]=0 }
  g.putImageData(d,0,0); return t
}

async function load(s){const i=new Image();i.src=s;await i.decode();return i}
;(async()=>{
  const img = await load(SHEET)
  const CW = img.width/3, CH = img.height/2
  const heads = []
  for(let r=0;r<2;r++) for(let c=0;c<3;c++){
    // take the WHOLE cell, key it, trim to the character, THEN drop the torso —
    // cropping the cell first meant guessing where the head ended in cell space,
    // which is not where it ends in INK space.
    const cut=document.createElement('canvas'); cut.width=Math.round(CW); cut.height=Math.round(CH)
    cut.getContext('2d').drawImage(img, c*CW, r*CH, CW, CH, 0,0, cut.width, cut.height)
    const full = keyGreen(cut)
    if(!full){ heads.push(null); continue }
    // head + ears is the top 82% of the character's own ink. 68% cut the muzzle off:
    // the ink is measured from EAR TIP, so the head's share of it is larger than it looks.
    const hh = Math.round(full.height*0.82)
    const top=document.createElement('canvas'); top.width=full.width; top.height=hh
    top.getContext('2d').drawImage(full, 0,0, full.width, hh, 0,0, full.width, hh)
    heads.push(keyGreen(top) || top)   // re-trim horizontally now the shoulders are gone
  }
  const host=document.getElementById('g')
  const row=(title, note, make)=>{
    const b=document.createElement('div'); b.className='box'
    b.innerHTML='<h2>'+title+'</h2><div class="s" style="margin:0 0 8px">'+note+'</div><div class="fr"></div><div class="m"></div>'
    host.appendChild(b); const fr=b.querySelector('.fr')
    heads.forEach((hd,i)=>{
      if(!hd) return
      const cell=document.createElement('div'); cell.className='cell'
      const {cv, lab} = make(hd, i)
      cell.appendChild(cv)
      const l=document.createElement('div'); l.className='lab'; l.textContent=lab
      cell.appendChild(l); fr.appendChild(cell)
    })
    return b
  }

  const mk=(hd, hpx, sil)=>{
    const w=Math.max(1, Math.round(hpx*(hd.width/hd.height)))
    const cv=document.createElement('canvas'); cv.width=w+8; cv.height=Math.round(hpx)+8
    const g=cv.getContext('2d'); g.imageSmoothingQuality='high'
    g.fillStyle='#1b1510'; g.fillRect(0,0,cv.width,cv.height)
    g.drawImage(sil?silhouette(hd):hd, 4,4, w, Math.round(hpx))
    return cv
  }

  row('A · REAL SIZE — '+HEAD_H.toFixed(0)+'px, on the sandstone floor',
      'this is what the player sees.',
      (hd,i)=>({cv:mk(hd,HEAD_H,false), lab:POSES[i]}))
  row('B · REAL SIZE, SILHOUETTE ONLY',
      'if two poses look the same here, they cannot carry different states in play.',
      (hd,i)=>({cv:mk(hd,HEAD_H,true), lab:POSES[i]}))
  row('C · 3x, for inspection',
      'the same sprites, magnified. checking the key edge and the beanie label.',
      (hd,i)=>({cv:mk(hd,HEAD_H*3,false), lab:POSES[i]}))
  row('D · 3x SILHOUETTE',
      'the ear shapes that have to do the work.',
      (hd,i)=>({cv:mk(hd,HEAD_H*3,true), lab:POSES[i]}))

  // report the key quality: how much of each sprite survived, and its aspect
  const rep = heads.map((h,i)=> h ? POSES[i]+' '+h.width+'x'+h.height : POSES[i]+' KEY FAILED')
  const m=document.createElement('div'); m.className='box'
  m.innerHTML='<h2>KEYED SPRITE SIZES</h2><div class="m">'+rep.join(' &nbsp;·&nbsp; ')+'</div>'
  host.appendChild(m)
  window.__done=true
})()
</script>`

writeFileSync(join(HERE, '_check.html'), html)
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 1180, height: 900, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_check.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 60000 })
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1180, height: Math.ceil(h) + 24, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'HEAD-CHECK.png'), fullPage: true })
await br.close()
console.log('HEAD-CHECK.png written · real head size', HEAD_H.toFixed(1), 'px')
