/* IDENTITY PARADE ONLY — the six characters of each cast, side by side.
 *
 * Two registers on purpose:
 *   1x  the TRUE Pixel-7 display size. This is the only size that decides.
 *   4x  nearest-neighbour, so a human (or a model) can actually SEE what the
 *       1x strip is made of without being allowed to judge sharpness by it.
 *
 * qa-real-render discipline: judge legibility at the DISPLAY size, use the zoom
 * only to diagnose WHY something does or does not read. Each row is drawn over
 * the dark corridor floor on top and the lit teal slab underneath, because a
 * character has to survive both backgrounds and most of this board is slab.
 *
 * Usage: node _qa-cast-parade.mjs cast-*.mjs
 * Output: output/sprites/CAST-PARADE.png
 */
import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5198;
const P = { floor: '#081a23', wall: '#17727d', lit: '#42a8b0', pit: '#01070b', bg: '#000000' };
const PX_BLEED = 0.06, SHADOW_A = 0.32;
const SHAPES = {
  chaser:   [[0, -7], [7, 0], [0, 7], [-7, 0]],
  ambusher: [[0, -7], [7, 6], [-7, 6]],
  flanker:  [[0, -7], [7, -2], [4, 7], [-4, 7], [-7, -2]],
  erratic:  [[0, -7], [7, 2], [0, 7], [-7, 2], [0, 0]],
  stalker:  [[-4, -7], [4, -7], [7, 0], [4, 7], [-4, 7], [-7, 0]],
};
const CTL_COL = { chaser: '#FF2E7E', ambusher: '#3DDC97', flanker: '#9FB6E8', erratic: '#F2F3EF', stalker: '#98A1B3' };
const ORDER = ['player', 'chaser', 'ambusher', 'flanker', 'erratic', 'stalker'];

const casts = [{ meta: { author: 'CONTROL', strategy: 'shipped placeholder' }, control: true }];
for (const f of process.argv.slice(2)) {
  try { const { CAST } = await import(pathToFileURL(f).href); casts.push(CAST); }
  catch (e) { console.log(`  !! skipped ${f}: ${e.message}`); }
}
console.log(`  ${casts.length} cast(s): ${casts.map(c => c.meta?.author).join(', ')}`);

const DATA = JSON.stringify({ casts, SHAPES, CTL_COL, ORDER, P, PX_BLEED, SHADOW_A });

const PAGE = `<style>
html,body{margin:0;background:#05070a;font-family:Geist,system-ui,-apple-system,sans-serif;color:#E8ECF1}
.wrap{padding:10px 18px 22px}
h2{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#f0b542;margin:16px 0 3px;font-weight:600}
p.s{font-size:10.5px;color:#9AA3B2;margin:0 0 7px;max-width:1050px;line-height:1.5}
.lab{font-size:9px;letter-spacing:.12em;text-transform:uppercase;color:#6b7583;margin:6px 0 3px}
canvas{display:block;border-radius:3px}
hr{border:0;border-top:1px solid #16202a;margin:14px 0 0}
</style><div id="out" class="wrap"></div><script>
const D=${DATA};
const out=document.getElementById('out');
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e;};

function shadow(x,w,h){x.save();x.globalAlpha=D.SHADOW_A;x.beginPath();
  x.ellipse(0.4,h*0.62,w*0.78,h*0.34,0,0,Math.PI*2);x.fillStyle=D.P.pit;x.fill();x.restore();}

function drawCtl(x,key){
  if(key==='player'){
    shadow(x,6,6); x.fillStyle='#00F0FF';
    x.beginPath(); const r=4,w=6,h=6;
    x.moveTo(-w+r,-h);x.arcTo(w,-h,w,h,r);x.arcTo(w,h,-w,h,r);x.arcTo(-w,h,-w,-h,r);x.arcTo(-w,-h,w,-h,r);
    x.closePath();x.fill(); x.fillStyle=D.P.bg;x.fillRect(2.5,-1.5,3,3); return;
  }
  shadow(x,7,7);
  const pts=D.SHAPES[key]; x.fillStyle=D.CTL_COL[key];
  x.beginPath();x.moveTo(pts[0][0],pts[0][1]);
  for(let k=1;k<pts.length;k++)x.lineTo(pts[k][0],pts[k][1]);
  x.closePath();x.fill();
  x.fillStyle=D.P.bg;x.fillRect(-4,-1.5,8,2.5);
}
function drawGrid(x,rows,pal){
  const h=rows.length,w=rows[0].length;
  shadow(x,w/2,h/2);
  const ink={'#':pal.body,'+':pal.light,'-':pal.shade,'o':pal.dark};
  let last=null;
  for(let ry=0;ry<h;ry++)for(let rx=0;rx<w;rx++){
    const ch=rows[ry][rx]; if(ch==='.')continue;
    const col=ink[ch]||pal.body;
    if(col!==last){x.fillStyle=col;last=col;}
    x.fillRect(rx-w/2,ry-h/2,1+D.PX_BLEED,1+D.PX_BLEED);
  }
}

/* tile = the shipped CSS tile; zoom = integer magnification, nearest-neighbour.
 * A pixel sheet MUST be magnified with smoothing OFF or the zoom slanders it —
 * session 2 learning #6, applied to the inspection path this time. */
function parade(cast,tile,zoom){
  const cell=Math.round(tile*2.7), head=13;
  const base=document.createElement('canvas');
  base.width=cell*6; base.height=cell;
  const x=base.getContext('2d');
  x.fillStyle=D.P.floor;x.fillRect(0,0,base.width,cell/2);
  x.fillStyle=D.P.wall; x.fillRect(0,cell/2,base.width,cell/2);
  D.ORDER.forEach((k,i)=>{
    x.save(); x.translate(cell*i+cell/2, cell/2); x.scale(tile/8,tile/8);
    if(cast.control) drawCtl(x,k); else drawGrid(x,cast.sprites[k],cast.palette[k]);
    x.restore();
  });
  const cv=document.createElement('canvas');
  cv.width=base.width*zoom; cv.height=base.height*zoom+head;
  const c=cv.getContext('2d');
  c.fillStyle='#05070a';c.fillRect(0,0,cv.width,cv.height);
  c.fillStyle='#8a93a2';c.font='9px Geist, sans-serif';c.textAlign='center';
  D.ORDER.forEach((k,i)=>c.fillText(k, cell*zoom*i+cell*zoom/2, 9));
  c.imageSmoothingEnabled=false;                     // <- the zoom must not lie
  c.drawImage(base,0,0,base.width,base.height,0,head,cv.width,cv.height-head);
  return cv;
}

for(const cast of D.casts){
  const m=cast.meta||{};
  out.appendChild(el('h2',null,(m.author||'?')+' — '+(m.strategy||'')));
  if(m.oneLine) out.appendChild(el('p','s',m.oneLine));
  out.appendChild(el('div','lab','TRUE SIZE — Pixel 7, 14.0px tile (this is the size that decides)'));
  out.appendChild(parade(cast,14.02,1));
  out.appendChild(el('div','lab','4x nearest-neighbour — diagnostic only, never judge sharpness here'));
  out.appendChild(parade(cast,14.02,4));
  out.appendChild(el('hr'));
}
window.R=1;
</script>`;

const server = createServer((_q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(PAGE); }).listen(PORT);
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1420, height: 1000, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
await page.evaluate(() => window.R);
await page.screenshot({ path: ROOT + 'output/sprites/CAST-PARADE.png', fullPage: true });
await browser.close();
server.close();
console.log('  written: output/sprites/CAST-PARADE.png');
