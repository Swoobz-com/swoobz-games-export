/* POV LAB — six cameras we can ACTUALLY BUILD, drawn by real Canvas2D.
 *
 * Nothing here is generated art. Every panel is painted by code of the same kind
 * that ships in js/game.js, from the REAL maze (js/maze.js LAYOUT, parsed at run
 * time) and the REAL crew renders (characterpacman/*.jpg, keyed live in-canvas).
 * If a panel looks like this, the game can look like this.
 *
 * Usage: node output/povlab/povlab.mjs
 */
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const GAME = join(HERE, '..', '..')
const CREW = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman'

/* ---- the real maze, parsed out of the shipped source ---- */
const mazeSrc = readFileSync(join(GAME, 'js', 'maze.js'), 'utf8')
const block = mazeSrc.slice(mazeSrc.indexOf('var LAYOUT = ['))
const LAYOUT = [...block.slice(0, block.indexOf('];')).matchAll(/'([^']*)'/g)].map(m => m[1])
if (LAYOUT.length !== 50) throw new Error('expected 50 maze rows, parsed ' + LAYOUT.length)
if (LAYOUT.some(r => r.length !== 25)) throw new Error('a parsed row is not 25 wide')

const jpg = (f) => 'data:image/jpeg;base64,' + readFileSync(join(CREW, f)).toString('base64')
const CAST = {
  rabbit: jpg('photo_2026-05-11_21-02-46 (2).jpg'),
  fox: jpg('photo_2026-05-11_21-02-45 (2).jpg'),
  panda: jpg('photo_2026-05-11_21-15-27.jpg'),
}

const PANEL_W = 380, PANEL_H = 506   // the real phone board panel, measured

const page = `<!doctype html><meta charset="utf-8"><style>
 *{margin:0;padding:0;box-sizing:border-box}
 body{background:#0d0f15;font-family:"Segoe UI",system-ui,sans-serif;padding:26px;color:#F0F0F0}
 h1{font-size:24px;letter-spacing:.12em;font-weight:600}
 .s{color:#858585;font-size:13px;margin:5px 0 20px}
 .grid{display:grid;grid-template-columns:repeat(3,${PANEL_W}px);gap:20px}
 .c{background:#161A23;border:1px solid #FFFFFF14;border-radius:10px;overflow:hidden}
 canvas{display:block;width:${PANEL_W}px;height:${PANEL_H}px}
 .cap{padding:10px 12px 12px}
 .n{color:#FFC83D;font-family:Consolas,monospace;font-size:17px;font-weight:700}
 .t{font-size:13.5px;font-weight:600;letter-spacing:.04em;margin-top:2px}
 .g{color:#98A1B3;font-size:11.5px;margin-top:4px;line-height:1.5}
 .cost{font-family:Consolas,monospace;font-size:11px;margin-top:6px}
 .ok{color:#A3E635}.mid{color:#FFC83D}.bad{color:#FF4135}
</style>
<h1>SIX CAMERAS WE CAN BUILD</h1>
<div class="s">Every panel below is painted by Canvas2D from the real js/maze.js LAYOUT and the real crew renders, at the true ${PANEL_W}x${PANEL_H} phone board panel. No generated art.</div>
<div class="grid" id="g"></div>
<script>
const LAYOUT = ${JSON.stringify(LAYOUT)}
const CAST = ${JSON.stringify(CAST)}
const PANEL_W = ${PANEL_W}, PANEL_H = ${PANEL_H}
const W = 25, H = 50
const isWall = (c, r) => (c < 0 || c >= W || r < 0 || r >= H) ? true : LAYOUT[r][c] === '#'
const isDot  = (c, r) => (c >= 0 && c < W && r >= 0 && r < H) && (LAYOUT[r][c] === '.' || LAYOUT[r][c] === 'o')

/* sandstone register — warm ground, so NO cyan anywhere (BAN 1). jade collectables (batch-2 cell 5). */
const PAL = {
  page:'#0d0f15', floor:'#1b1510', floorLit:'#241c14',
  crown:'#d9c096', crownLit:'#efdcb8', side:'#9c7f56', sideDark:'#5f4c33', edge:'#2e2418',
  jade:'#7fd39a', jadeDark:'#2f6b4c', gold:'#e8b451',
}

/* WHERE THE CAST STANDS — asserted, never assumed.
 * The first cut hardcoded (12,9) and (9,6). Both are '#'. The rabbit and fox were
 * drawn INSIDE STONE in the oblique and perspective panels, and in the isometric
 * panels they silently VANISHED instead — iso only draws cast in its non-wall
 * branch, so an illegal tile fails invisibly. That is the whole lesson: an
 * assumed-legal position fails loudly in one renderer and silently in another. */
const CASTPOS = [['rabbit',12,8], ['fox',10,4], ['panda',16,13]]
for (const [who,c,r] of CASTPOS) {
  if (isWall(c,r)) throw new Error('cast in a wall: ' + who + ' (' + c + ',' + r + ') = "' + LAYOUT[r][c] + '"')
}
const castHere = (c,r) => CASTPOS.find(p => p[1]===c && p[2]===r)

/* ---------- key the blue seamless off a crew render, in-canvas ---------- */
function keyed(img) {
  const k = document.createElement('canvas'); k.width = img.width; k.height = img.height
  const x = k.getContext('2d'); x.drawImage(img, 0, 0)
  const d = x.getImageData(0, 0, k.width, k.height), p = d.data, w = k.width, h = k.height
  // blue seamless: blue clearly dominates red. the uniform is white / orange / black — none satisfy it.
  const isBg = (i) => (p[i+2] - p[i] > 18) && (p[i+2] > 70)
  // flood from the border so nothing interior is eaten
  const seen = new Uint8Array(w*h), st = []
  for (let c = 0; c < w; c++) { st.push(c); st.push((h-1)*w + c) }
  for (let r = 0; r < h; r++) { st.push(r*w); st.push(r*w + w-1) }
  while (st.length) {
    const q = st.pop(); if (seen[q]) continue; seen[q] = 1
    const i = q*4; if (!isBg(i)) continue
    p[i+3] = 0
    const c = q % w, r = (q - c) / w
    if (c > 0) st.push(q-1); if (c < w-1) st.push(q+1)
    if (r > 0) st.push(q-w); if (r < h-1) st.push(q+w)
  }
  x.putImageData(d, 0, 0)
  // trim to the ink bbox so the sprite's own scale is meaningful
  let x0=w, y0=h, x1=0, y1=0
  for (let r=0;r<h;r++) for (let c=0;c<w;c++) { if (p[(r*w+c)*4+3] > 8) { if(c<x0)x0=c; if(c>x1)x1=c; if(r<y0)y0=r; if(r>y1)y1=r } }
  const t = document.createElement('canvas'); t.width = x1-x0+1; t.height = y1-y0+1
  t.getContext('2d').drawImage(k, x0, y0, t.width, t.height, 0, 0, t.width, t.height)
  return t
}

/* draw a billboard sprite standing ON tile centre (sx,sy), h px tall */
function billboard(g, spr, sx, sy, hpx) {
  const w = hpx * (spr.width / spr.height)
  g.save()
  g.globalAlpha = 0.30; g.fillStyle = '#000'
  g.beginPath(); g.ellipse(sx, sy, w*0.34, w*0.14, 0, 0, 6.284); g.fill()
  g.globalAlpha = 1
  g.drawImage(spr, sx - w/2, sy - hpx, w, hpx)
  g.restore()
}

function jadeCoin(g, x, y, r) {
  g.fillStyle = PAL.gold; g.beginPath(); g.ellipse(x, y, r, r*0.62, 0, 0, 6.284); g.fill()
  g.fillStyle = PAL.jade; g.beginPath(); g.ellipse(x, y, r*0.74, r*0.46, 0, 0, 6.284); g.fill()
  g.fillStyle = PAL.jadeDark; g.beginPath(); g.ellipse(x, y-r*0.06, r*0.34, r*0.20, 0, 0, 6.284); g.fill()
}

/* ================= 1. TOP-DOWN, WHOLE BOARD ================= */
function topdown(g, S) {
  const T = Math.min(PANEL_W / W, PANEL_H / H)
  const ox = (PANEL_W - W*T)/2, oy = (PANEL_H - H*T)/2
  g.fillStyle = PAL.floor; g.fillRect(ox, oy, W*T, H*T)
  for (let r=0;r<H;r++) for (let c=0;c<W;c++) {
    if (isWall(c,r)) { g.fillStyle = PAL.crown; g.fillRect(ox+c*T, oy+r*T, T, T) }
    else if (isDot(c,r)) { g.fillStyle = PAL.jade; g.beginPath(); g.arc(ox+(c+.5)*T, oy+(r+.5)*T, T*0.17, 0, 6.284); g.fill() }
  }
  for (const [who,c,r] of CASTPOS) billboard(g, S[who], ox+(c+0.5)*T, oy+(r+1)*T, T*2.4)
}

/* ================= 2. OBLIQUE / CABINET ================= */
function oblique(g, S, VC=13, VR=17, C0=6, R0=2) {
  const T = PANEL_W / VC, HGT = T * 0.85
  const px = (c) => (c - C0) * T, py = (r) => (r - R0) * T + HGT + 8
  g.fillStyle = PAL.floor; g.fillRect(0,0,PANEL_W,PANEL_H)
  for (let r=R0;r<R0+VR;r++) {
    for (let c=C0;c<C0+VC;c++) if (isWall(c,r)) {
      const x = px(c), y = py(r)
      if (!isWall(c, r+1)) { g.fillStyle = PAL.side; g.fillRect(x, y+T-HGT, T, HGT)
        g.fillStyle = PAL.sideDark; g.fillRect(x, y+T-HGT*0.28, T, HGT*0.28) }
      g.fillStyle = PAL.crown; g.fillRect(x, y-HGT+T-HGT, T, T)
      g.fillStyle = PAL.crownLit; g.fillRect(x, y-HGT+T-HGT, T, 2)
    }
    for (let c=C0;c<C0+VC;c++) if (isDot(c,r)) jadeCoin(g, px(c)+T/2, py(r)+T*0.62, T*0.20)
    for (const [who,cc,rr] of CASTPOS)
      if (rr === r) billboard(g, S[who], px(cc)+T/2, py(r)+T*0.72, who==='rabbit' ? T*1.7 : T*1.6)
  }
}

/* ================= 3. TRUE ISOMETRIC 2:1 ================= */
function iso(g, S, C0=5, R0=3, N=13) {
  const TW = 60, TH = 30, HGT = 26
  const cx = PANEL_W/2, cy = 74
  const px = (c,r) => cx + (c-C0 - (r-R0)) * TW/2
  const py = (c,r) => cy + (c-C0 + (r-R0)) * TH/2
  g.fillStyle = PAL.page; g.fillRect(0,0,PANEL_W,PANEL_H)
  const rhomb = (x,y,dy) => { g.beginPath(); g.moveTo(x, y-dy); g.lineTo(x+TW/2, y+TH/2-dy); g.lineTo(x, y+TH-dy); g.lineTo(x-TW/2, y+TH/2-dy); g.closePath() }
  for (let s=0; s<N*2; s++) for (let c=C0;c<C0+N;c++) {
    const r = R0 + (s - (c-C0)); if (r < R0 || r >= R0+N) continue
    const x = px(c,r), y = py(c,r)
    if (isWall(c,r)) {
      g.fillStyle = PAL.sideDark   // left face
      g.beginPath(); g.moveTo(x-TW/2, y+TH/2); g.lineTo(x, y+TH); g.lineTo(x, y+TH-HGT); g.lineTo(x-TW/2, y+TH/2-HGT); g.closePath(); g.fill()
      g.fillStyle = PAL.side       // right face
      g.beginPath(); g.moveTo(x+TW/2, y+TH/2); g.lineTo(x, y+TH); g.lineTo(x, y+TH-HGT); g.lineTo(x+TW/2, y+TH/2-HGT); g.closePath(); g.fill()
      g.fillStyle = PAL.crown; rhomb(x, y, HGT); g.fill()
      g.lineWidth = 1.6; g.strokeStyle = PAL.edge; rhomb(x, y, HGT); g.stroke()
      g.lineWidth = 1.2; g.strokeStyle = PAL.crownLit
      g.beginPath(); g.moveTo(x-TW/2, y+TH/2-HGT); g.lineTo(x, y-HGT); g.lineTo(x+TW/2, y+TH/2-HGT); g.stroke()
    } else {
      g.fillStyle = ((c+r) & 1) ? PAL.floor : PAL.floorLit; rhomb(x, y, 0); g.fill()
      g.strokeStyle = PAL.edge; g.lineWidth = 1; rhomb(x, y, 0); g.stroke()
      if (isDot(c,r)) jadeCoin(g, x, y+TH/2, 11)
      const who = castHere(c,r)
      if (who) billboard(g, S[who[0]], x, y+TH/2+4, who[0]==='rabbit' ? 78 : 72)
    }
  }
}

/* ================= 4. ROW-SCALED PERSPECTIVE (today's engine, tightened) ================= */
function persp(g, S, R0=2, VR=18) {
  const KX = 1.85
  const u = (r) => (r - R0) / VR
  const sc = (r) => 1 / (1 + (KX-1) * (1 - u(r)))
  const py = (r) => 24 + (PANEL_H - 24) * (u(r) + 0.42*u(r)*u(r)) / 1.42
  const T0 = PANEL_W / W * 1.55
  const px = (c, r) => PANEL_W/2 + (c - 12.5) * T0 * sc(r)
  g.fillStyle = PAL.floor; g.fillRect(0,0,PANEL_W,PANEL_H)
  for (let r=R0; r<R0+VR; r++) {
    const yB = py(r+1), yT = py(r), T = T0*sc(r), HGT = (yB-yT)*1.5
    for (let c=0;c<W;c++) if (isWall(c,r)) {
      const x = px(c, r) , xr = px(c+1, r)
      if (!isWall(c, r+1)) { g.fillStyle = PAL.side; g.fillRect(x, yB-HGT, xr-x, HGT)
        g.fillStyle = PAL.sideDark; g.fillRect(x, yB-HGT*0.26, xr-x, HGT*0.26) }
      g.fillStyle = PAL.crown; g.fillRect(x, yT-HGT, xr-x, (yB-yT))
      g.fillStyle = PAL.crownLit; g.fillRect(x, yT-HGT, xr-x, 1.6)
    }
    for (let c=0;c<W;c++) if (isDot(c,r)) jadeCoin(g, (px(c,r)+px(c+1,r))/2, yB-2, Math.max(3, T*0.22))
    for (const [who,cc,rr] of CASTPOS)
      if (rr === r) billboard(g, S[who], px(cc+0.5,r), yB, (yB-yT)*(who==='rabbit'?3.0:2.8))
  }
}

/* ================= 5. ISO + FOLLOW WINDOW ================= */
function isoFollow(g, S) {
  const PC = CASTPOS[0][1], PR = CASTPOS[0][2], N = 9
  iso(g, S, PC - (N>>1), PR - (N>>1), N)
  const vg = g.createRadialGradient(PANEL_W/2, PANEL_H*0.46, PANEL_W*0.24, PANEL_W/2, PANEL_H*0.46, PANEL_W*0.62)
  vg.addColorStop(0, 'rgba(13,15,21,0)'); vg.addColorStop(1, PAL.page)
  g.fillStyle = vg; g.fillRect(0,0,PANEL_W,PANEL_H)
}

/* ================= 6. RAYCAST FIRST-PERSON ================= */
function raycast(g, S) {
  // row 8 is a full-width open corridor; stand at its west end and look east down it
  const pxs = 2.5, pys = 8.5, ang = 0, fov = Math.PI/2.6
  g.fillStyle = '#1a2030'; g.fillRect(0,0,PANEL_W,PANEL_H/2)
  g.fillStyle = PAL.floor; g.fillRect(0,PANEL_H/2,PANEL_W,PANEL_H/2)
  const COL = 2
  for (let sx=0; sx<PANEL_W; sx+=COL) {
    const a = ang + (sx/PANEL_W - 0.5) * fov
    const dx = Math.cos(a), dy = Math.sin(a)
    let t = 0, hit = false, side = 0
    while (t < 14 && !hit) {
      t += 0.01
      const mc = Math.floor(pxs + dx*t), mr = Math.floor(pys + dy*t)
      if (isWall(mc, mr)) { hit = true
        const fx = (pxs + dx*t) - mc, fy = (pys + dy*t) - mr
        side = (Math.min(fx, 1-fx) < Math.min(fy, 1-fy)) ? 0 : 1 }
    }
    const d = t * Math.cos(a - ang)
    const hgt = Math.min(PANEL_H*1.9, PANEL_H / d * 1.15)
    const wx = pxs + dx*t, wy = pys + dy*t
    const along = side ? (wx - Math.floor(wx)) : (wy - Math.floor(wy))   // texture u
    // sandstone block courses: darken the mortar lines in both axes
    const course = (Math.abs(((along*3) % 1) - 0.5) < 0.06) ? 0.72 : 1
    let shade = Math.max(0.10, 1 - d/9) * (side ? 0.62 : 1) * course
    const mix = (hex, k) => { const n = parseInt(hex.slice(1),16)
      return 'rgb(' + Math.round((n>>16&255)*k) + ',' + Math.round((n>>8&255)*k) + ',' + Math.round((n&255)*k) + ')' }
    const top = PANEL_H/2 - hgt/2
    g.fillStyle = mix(PAL.crown, shade); g.fillRect(sx, top, COL, hgt)
    // horizontal mortar courses so a corridor reads as masonry, not a wash
    g.fillStyle = mix(PAL.edge, Math.max(0.3, shade))
    for (let k = 1; k < 5; k++) g.fillRect(sx, top + hgt*k/5, COL, Math.max(1, hgt*0.012))
  }
  // floor haze so distance reads
  const fg = g.createLinearGradient(0, PANEL_H/2, 0, PANEL_H)
  fg.addColorStop(0, 'rgba(27,21,16,0.95)'); fg.addColorStop(1, 'rgba(58,44,32,0)')
  g.fillStyle = fg; g.fillRect(0, PANEL_H/2, PANEL_W, PANEL_H/2)
  billboard(g, S.fox, PANEL_W*0.62, PANEL_H*0.62, 118)
  jadeCoin(g, PANEL_W*0.46, PANEL_H*0.70, 15)
  jadeCoin(g, PANEL_W*0.50, PANEL_H*0.60, 10)
  jadeCoin(g, PANEL_W*0.52, PANEL_H*0.555, 7)
}

const PANELS = [
  ['1','TOP-DOWN, WHOLE BOARD','all 25x50 · the control','This is what Pac-Man is. Everything fits; nothing reads. The crew is 9px.','ok','FREE — already built'],
  ['2','OBLIQUE / CABINET','13x17 visible','Walls extrude straight up, no convergence. Tiles stay axis-aligned so ONE wall sprite blits everywhere.','ok','CHEAP — re-skin, no new camera'],
  ['3','TRUE ISOMETRIC 2:1','13x13 visible','The classic buildable 3D. Tile shape is identical at every position, so the whole wall set bakes once.','ok','CHEAP — new projection, ~1 file'],
  ['4','ROW-SCALED PERSPECTIVE','25x18 visible','Today\\'s engine, tightened. Real convergence. Sprites need a per-row scale or a bake per depth band.','mid','MODERATE — engine exists, needs retune'],
  ['5','ISOMETRIC + FOLLOW','9x9 around the player','Iso with the camera cropped to the player. The crew is finally big. Needs a follow camera, which does not exist yet.','mid','MODERATE — iso + new camera code'],
  ['6','RAYCAST FIRST-PERSON','one corridor','Wolfenstein-style column renderer. Cheap to run, but you cannot see the maze, and it breaks the never-occlude rule and swipe input.','bad','BUILDABLE, BUT A DIFFERENT GAME'],
]
const FNS = [topdown, oblique, iso, persp, isoFollow, raycast]

async function load(src) { const i = new Image(); i.src = src; await i.decode(); return i }
;(async () => {
  const S = {}
  for (const k of Object.keys(CAST)) S[k] = keyed(await load(CAST[k]))
  const host = document.getElementById('g')
  PANELS.forEach(([n,t,vis,note,cls,cost], i) => {
    const d = document.createElement('div'); d.className = 'c'
    d.innerHTML = '<canvas width="'+${PANEL_W}+'" height="'+${PANEL_H}+'"></canvas>' +
      '<div class="cap"><div class="n">'+n+'</div><div class="t">'+t+'</div>' +
      '<div class="g"><b>'+vis+'</b> — '+note+'</div>' +
      '<div class="cost '+cls+'">'+cost+'</div></div>'
    host.appendChild(d)
    const g = d.querySelector('canvas').getContext('2d')
    g.fillStyle = PAL.page; g.fillRect(0,0,${PANEL_W},${PANEL_H})
    FNS[i](g, S)
  })
  window.__done = true
})()
</script>`

writeFileSync(join(HERE, '_lab.html'), page)
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const pg = await br.newPage()
pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
await pg.setViewport({ width: 1300, height: 1200, deviceScaleFactor: 2 })
await pg.goto('file://' + join(HERE, '_lab.html').replace(/\\/g, '/'))
await pg.waitForFunction('window.__done === true', { timeout: 60000 })
const h = await pg.evaluate(() => document.body.scrollHeight)
await pg.setViewport({ width: 1300, height: Math.ceil(h) + 30, deviceScaleFactor: 2 })
await pg.screenshot({ path: join(HERE, 'POV-LAB.png'), fullPage: true })
await br.close()
console.log('POV-LAB.png written · maze rows parsed:', LAYOUT.length, '· page height', h)
