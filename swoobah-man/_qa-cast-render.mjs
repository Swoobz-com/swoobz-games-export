/* CAST DISTINGUISHABILITY — the visual half.
 *
 * Renders the CONTROL (current shipped polygons) and every candidate cast onto
 * the REAL maze topology at the TWO shipped tile sizes, plus an identity parade
 * at true display size over BOTH backgrounds a character actually stands on.
 *
 * Pairs with _qa-cast-metric.mjs (the numeric half). IoU sees outline only; it
 * is blind to interior value, heading and how a character reads against the
 * board. That is what this one is for. Neither decides alone.
 *
 * Drawing technique matches js/game.js drawAvatarPixels exactly: one fillRect
 * per lit pixel, in INTERNAL units under the board's own scale transform, with
 * the same PX_BLEED 0.06 seam guard. So what this renders is what the engine
 * will render — not an approximation of it.
 *
 * Usage: node _qa-cast-render.mjs output/sprites/cast-A-*.mjs [more...]
 * Output: output/sprites/CAST-COMPARE.png
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5197;

/* Board palette — read from js/game.js PAL, not invented. */
const P = {
  floor: '#081a23', mass: '#0f4a55', wall: '#17727d', lit: '#42a8b0',
  gold: '#f0b542', pit: '#01070b', bg: '#000000',
};
const PX_BLEED = 0.06, SHADOW_A = 0.32;

/* The CURRENT shipped cast, transcribed from js/game.js for the control. */
const SHAPES = {
  chaser:   [[0, -7], [7, 0], [0, 7], [-7, 0]],
  ambusher: [[0, -7], [7, 6], [-7, 6]],
  flanker:  [[0, -7], [7, -2], [4, 7], [-4, 7], [-7, -2]],
  erratic:  [[0, -7], [7, 2], [0, 7], [-7, 2], [0, 0]],
  stalker:  [[-4, -7], [4, -7], [7, 0], [4, 7], [-4, 7], [-7, 0]],
};
const CTL_COL = {
  chaser: '#FF2E7E', ambusher: '#3DDC97', flanker: '#9FB6E8',
  erratic: '#F2F3EF', stalker: '#98A1B3',
};
const HUNTERS = ['chaser', 'ambusher', 'flanker', 'erratic', 'stalker'];
const ORDER = ['player', ...HUNTERS];

// ── maze topology, from the real js/maze.js ─────────────────────────────────
const g = {};
new Function('window', readFileSync(ROOT + 'js/maze.js', 'utf8'))(g);
const Maze = g.SwoobahMaze;
const grid = Maze.build();
const walls = [], dots = [];
for (let r = 0; r < Maze.H; r++) for (let c = 0; c < Maze.W; c++) {
  if (Maze.isWall(grid, c, r)) walls.push([c, r]);
  else if (grid.orbs[r * Maze.W + c]) dots.push([c, r]);
}

// ── load candidates ─────────────────────────────────────────────────────────
const casts = [{ meta: { author: 'CONTROL', strategy: 'shipped placeholder polygons' }, control: true }];
for (const f of process.argv.slice(2)) {
  try {
    const { CAST } = await import(pathToFileURL(f).href);
    casts.push(CAST);
  } catch (e) { console.log(`  !! skipped ${f}: ${e.message}`); }
}
console.log(`  rendering ${casts.length} cast(s): ${casts.map(c => c.meta?.author).join(', ')}`);

const DATA = JSON.stringify({ W: Maze.W, H: Maze.H, walls, dots, casts, SHAPES, CTL_COL, ORDER, HUNTERS, P, PX_BLEED, SHADOW_A });

const PAGE = `<style>
html,body{margin:0;background:#05070a;font-family:Geist,system-ui,-apple-system,sans-serif;color:#E8ECF1}
h2{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#f0b542;margin:20px 0 2px;font-weight:600}
h3{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#9AA3B2;margin:10px 0 5px;font-weight:500}
p.s{font-size:11px;color:#9AA3B2;margin:2px 0 6px;max-width:900px;line-height:1.5}
.row{display:flex;gap:26px;align-items:flex-start;flex-wrap:wrap}
canvas{display:block;border-radius:4px}
.wrap{padding:6px 22px 20px}
hr{border:0;border-top:1px solid #16202a;margin:16px 0 0}
</style><div id="out" class="wrap"></div><script>
const D = ${DATA};
const set = new Set(D.walls.map(w=>w[1]*D.W+w[0]));
const WALL=(c,r)=>c<0||c>=D.W||r<0||r>=D.H?false:set.has(r*D.W+c);
const out = document.getElementById('out');
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e;};

/* THE BOARD — the real topology, the real palette, the real slab grammar
 * (mass below, face on top, lit rim where open air is above). */
function board(x, tile, pad){
  x.fillStyle=D.P.floor; x.fillRect(0,0,x.canvas.width,x.canvas.height);
  for(const [c,r] of D.walls){
    const px=pad+c*tile, py=pad+r*tile;
    x.fillStyle=D.P.mass; x.fillRect(px,py+tile*0.13,tile,tile);
    x.fillStyle=D.P.wall; x.fillRect(px,py,tile,tile);
    if(!WALL(c,r-1)){x.fillStyle=D.P.lit;x.fillRect(px,py,tile,Math.max(1,tile*0.08));}
  }
  for(const [c,r] of D.dots){
    x.beginPath();x.arc(pad+c*tile+tile/2,pad+r*tile+tile/2,tile*0.19,0,7);
    x.fillStyle=D.P.gold;x.fill();
  }
}

/* Contact shadow — every object on this board has one, so a sprite without one
 * is a flat shape pasted onto a lit surface. game.js:1485 */
function shadow(x,w,h){
  x.save(); x.globalAlpha=D.SHADOW_A;
  x.beginPath(); x.ellipse(0.4,h*0.62,w*0.78,h*0.34,0,0,Math.PI*2);
  x.fillStyle=D.P.pit; x.fill(); x.restore();
}

/* CONTROL sprite: the polygon + the one shared visor rect. game.js:1697-1706 */
function drawCtl(x,key){
  if(key==='player'){
    shadow(x,6,6);
    x.fillStyle='#00F0FF';
    x.beginPath();
    const r=4,w=6,h=6;
    x.moveTo(-w+r,-h);x.arcTo(w,-h,w,h,r);x.arcTo(w,h,-w,h,r);x.arcTo(-w,h,-w,-h,r);x.arcTo(-w,-h,w,-h,r);
    x.closePath();x.fill();
    x.fillStyle=D.P.bg; x.fillRect(4-1.5,-1.5,3,3);
    return;
  }
  shadow(x,7,7);
  const pts=D.SHAPES[key];
  x.fillStyle=D.CTL_COL[key];
  x.beginPath();x.moveTo(pts[0][0],pts[0][1]);
  for(let k=1;k<pts.length;k++)x.lineTo(pts[k][0],pts[k][1]);
  x.closePath();x.fill();
  x.fillStyle=D.P.bg; x.fillRect(-4,-1.5,8,2.5);
}

/* CANDIDATE sprite: one fillRect per lit pixel, in internal units, with the
 * same seam bleed the engine uses. Identical technique to drawAvatarPixels. */
function drawGrid(x,rows,pal){
  const h=rows.length,w=rows[0].length;
  shadow(x,w/2,h/2);
  const ink={'#':pal.body,'+':pal.light,'-':pal.shade,'o':pal.dark};
  let last=null;
  for(let ry=0;ry<h;ry++)for(let rx=0;rx<w;rx++){
    const ch=rows[ry][rx]; if(ch==='.')continue;
    const col=ink[ch]||pal.body;
    if(col!==last){x.fillStyle=col;last=col;}
    x.fillRect(rx-w/2, ry-h/2, 1+D.PX_BLEED, 1+D.PX_BLEED);
  }
}

function place(x,cast,key,tile,pad,c,r){
  x.save();
  x.translate(pad+c*tile+tile/2, pad+r*tile+tile/2);
  x.scale(tile/8, tile/8);                       // internal unit -> CSS px
  if(cast.control) drawCtl(x,key); else drawGrid(x,cast.sprites[key],cast.palette[key]);
  x.restore();
}

/* Placed so every character sits in a real corridor, several on a slab edge and
 * several deep in a dark corridor, because the board is two backgrounds. */
const CAST_POS = {player:[13,25], chaser:[6,8], ambusher:[21,14], flanker:[9,20], erratic:[16,5], stalker:[4,17]};

function boardPanel(cast,tile,label){
  const pad=8;
  const cv=document.createElement('canvas');
  cv.width=D.W*tile+pad*2; cv.height=D.H*tile+pad*2;
  const x=cv.getContext('2d');
  board(x,tile,pad);
  for(const k of D.ORDER){const [c,r]=CAST_POS[k]; place(x,cast,k,tile,pad,c,r);}
  const w=document.createElement('div');
  w.appendChild(el('h3',null,label));
  w.appendChild(cv);
  return w;
}

/* IDENTITY PARADE — the six side by side at true Pixel-7 display size, the top
 * half over the dark corridor floor and the bottom half over a lit slab, since
 * a character has to survive both. Then the same at desktop tile. */
function parade(cast,tile,label){
  const cell=Math.round(tile*2.6), padT=16;
  const cv=document.createElement('canvas');
  cv.width=cell*6; cv.height=cell+padT;
  const x=cv.getContext('2d');
  x.fillStyle=D.P.floor; x.fillRect(0,padT,cv.width,cell/2);
  x.fillStyle=D.P.wall;  x.fillRect(0,padT+cell/2,cv.width,cell/2);
  x.fillStyle='#9AA3B2'; x.font='9px Geist, sans-serif'; x.textAlign='center';
  D.ORDER.forEach((k,i)=>{
    x.fillText(k, cell*i+cell/2, 10);
    x.save();
    x.translate(cell*i+cell/2, padT+cell/2);
    x.scale(tile/8,tile/8);
    if(cast.control) drawCtl(x,k); else drawGrid(x,cast.sprites[k],cast.palette[k]);
    x.restore();
  });
  const w=document.createElement('div');
  w.appendChild(el('h3',null,label));
  w.appendChild(cv);
  return w;
}

for(const cast of D.casts){
  const m=cast.meta||{};
  out.appendChild(el('h2',null, (m.author||'?') + ' — ' + (m.strategy||'')));
  if(m.oneLine) out.appendChild(el('p','s', m.oneLine));
  const r1=el('div','row');
  r1.appendChild(parade(cast,14.02,'identity parade — Pixel 7 (14.0px tile), dark floor over lit slab'));
  r1.appendChild(parade(cast,23.61,'identity parade — desktop (23.6px tile)'));
  out.appendChild(r1);
  const r2=el('div','row');
  r2.appendChild(boardPanel(cast,14.02,'on the real board — Pixel 7, 14.0px tile'));
  r2.appendChild(boardPanel(cast,23.61,'on the real board — desktop, 23.6px tile'));
  out.appendChild(r2);
  out.appendChild(el('hr'));
}
window.R=1;
</script>`;

const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(PAGE);
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1700, height: 1200, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
await page.evaluate(() => window.R);
await page.screenshot({ path: ROOT + 'output/sprites/CAST-COMPARE.png', fullPage: true });
await browser.close();
server.close();
console.log('  written: output/sprites/CAST-COMPARE.png');
