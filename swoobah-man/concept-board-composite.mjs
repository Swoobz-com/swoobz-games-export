/* THE REAL MAZE, PAINTED WITH TIM'S GENERATED SANDSTONE.
 *
 * This is the approach that worked before (ee509a2, "a GRID-ALIGNED playset
 * board, composited from generated art") and the one HANDOFF learning #4
 * prescribes: GEOMETRY STAYS PROCEDURAL, GENERATION SUPPLIES MATERIALS.
 *
 * Slices four patches out of the 4K plate — wall top, wall front face, sand,
 * scarab coin — and composites them onto the real 28x31 topology. Every wall
 * draws a lit TOP plus a shadowed FRONT FACE below it, rows painted back to
 * front, which is what produces the reference's camera feel WITHOUT shearing
 * the grid: each tile is still a square tile, so UP on the d-pad is still up.
 *
 * Output: output/ruin/BOARD-COMPOSITE.jpg
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5204;

const g = {};
new Function('window', readFileSync(ROOT + 'js/maze.js', 'utf8'))(g);
const Maze = g.SwoobahMaze;
const grid = Maze.build();
const walls = [], dots = [];
for (let r = 0; r < Maze.H; r++) for (let c = 0; c < Maze.W; c++) {
  if (Maze.isWall(grid, c, r)) walls.push([c, r]);
  else if (grid.orbs[r * Maze.W + c]) dots.push([c, r]);
}

/* Slice rectangles into the 4096x4096 plate, in source pixels. Tuned by eye
 * against output/ruin/topdown-A.png and adjustable — the whole point of doing
 * this procedurally is that a bad slice costs a re-render, not credits. */
const SLICES = {
  wallTop:  { x: 205,  y: 164,  w: 940, h: 650 },   // plain sunlit block field
  wallGlyph:{ x: 1968, y: 300,  w: 900, h: 520 },   // a carved hieroglyph panel
  wallFace: { x: 1968, y: 900,  w: 900, h: 260 },   // the shadowed course below
  sand:     { x: 700,  y: 3100, w: 1100, h: 800 },  // open sand, ripples + grain
  coin:     { x: 2676, y: 2081, w: 348, h: 348 },   // one scarab coin
};

const DATA = JSON.stringify({ W: Maze.W, H: Maze.H, walls, dots, SLICES });

const PAGE = `<style>
html,body{margin:0;background:#0a0b0e;font-family:Geist,system-ui,sans-serif;color:#E8ECF1}
.wrap{padding:14px 20px 24px}
h2{font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:#f0b542;margin:16px 0 3px;font-weight:600}
p.s{font-size:11.5px;color:#9AA3B2;margin:0 0 9px;max-width:1150px;line-height:1.55}
.row{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}
canvas{display:block;border-radius:6px}
.lab{font-size:9.5px;letter-spacing:.13em;text-transform:uppercase;color:#6b7583;margin:7px 0 4px}
</style><div id="out" class="wrap"></div><script>
const D=${DATA};
const set=new Set(D.walls.map(w=>w[1]*D.W+w[0]));
const WALL=(c,r)=>c<0||c>=D.W||r<0||r>=D.H?false:set.has(r*D.W+c);
const out=document.getElementById('out');
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e;};
const load=(s)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=s;});

/* cut a slice into its own canvas once, so the per-tile blits are cheap */
function cut(img, s){
  const c=document.createElement('canvas'); c.width=s.w; c.height=s.h;
  c.getContext('2d').drawImage(img, s.x,s.y,s.w,s.h, 0,0,s.w,s.h);
  return c;
}
/* the coin, masked to a disc so it composites cleanly over any ground */
function coinDisc(img,s){
  const c=document.createElement('canvas'); c.width=s.w; c.height=s.h;
  const x=c.getContext('2d');
  x.save(); x.beginPath(); x.arc(s.w/2,s.h/2,s.w*0.46,0,7); x.clip();
  x.drawImage(img, s.x,s.y,s.w,s.h, 0,0,s.w,s.h);
  x.restore();
  return c;
}

window.R=(async()=>{
  const plate = await load('/plate.png');
  const T = { top:cut(plate,D.SLICES.wallTop), glyph:cut(plate,D.SLICES.wallGlyph),
              face:cut(plate,D.SLICES.wallFace), sand:cut(plate,D.SLICES.sand),
              coin:coinDisc(plate,D.SLICES.coin) };

  function board(tile, ext){
    const EXT=Math.round(tile*ext), PAD=Math.round(tile*1.2);
    const cv=document.createElement('canvas');
    cv.width=D.W*tile+PAD*2; cv.height=D.H*tile+PAD*2+EXT;
    const x=cv.getContext('2d');
    const X=(c)=>PAD+c*tile, Y=(r)=>PAD+EXT+r*tile;

    /* 1. the sand ground, tiled, slightly rotated per patch so the ripples do
     *    not form an obvious repeat */
    const st=D.SLICES.sand, step=Math.round(tile*5);
    for(let py=0; py<cv.height; py+=step) for(let px=0; px<cv.width; px+=step){
      x.drawImage(T.sand, 0,0,st.w,st.h, px,py, step,step);
    }
    /* FIGURE/GROUND. First pass darkened the sand hard to save the gold, and it
     * inverted the board: the corridors read as trenches and the light stone
     * read as the walkable space. Wrong way round.
     *
     * The money is saved by the COIN instead. The generated scarab is not flat
     * gold — it is a bright gold ring around a dark centre, so it carries its
     * own internal contrast and does not need a dark floor underneath it. That
     * lets the corridors stay sand-coloured, like the reference, and lets the
     * WALLS be the thing that reads as raised (via their cast shadow and face). */
    x.save(); x.globalCompositeOperation='multiply';
    x.fillStyle='#cfae8b'; x.fillRect(0,0,cv.width,cv.height);
    x.restore();

    /* 2. long cast shadows, one raking sun from the upper left */
    x.save(); x.globalAlpha=0.40; x.fillStyle='#3a2214';
    for(const [c,r] of D.walls){
      x.beginPath();
      x.roundRect(X(c)+tile*0.30, Y(r)+tile*0.34+EXT*0.15, tile*1.02, tile+EXT*0.7, tile*0.22);
      x.fill();
    }
    x.restore();

    /* 3. the walls, back to front, each a lit TOP over a shadowed FRONT FACE */
    const ft=D.SLICES.wallFace, tt=D.SLICES.wallTop, gt=D.SLICES.wallGlyph;
    for(let r=0;r<D.H;r++){
      for(let c=0;c<D.W;c++){
        if(!WALL(c,r)) continue;
        const px=X(c), py=Y(r);
        if(!WALL(c,r+1) && EXT>1){
          x.drawImage(T.face, 0,0,ft.w,ft.h, px, py+tile-1, tile, EXT+1);
          // deepen the bottom of the face so it sits into the ground
          const sg=x.createLinearGradient(0,py+tile,0,py+tile+EXT);
          sg.addColorStop(0,'rgba(0,0,0,0)'); sg.addColorStop(1,'rgba(20,10,4,0.62)');
          x.fillStyle=sg; x.fillRect(px, py+tile-1, tile, EXT+1);
        }
        // top face: glyph panels on a deterministic subset, plain block otherwise
        const useGlyph = ((c*5+r*11)%4===0);
        const src = useGlyph? T.glyph : T.top, ss = useGlyph? gt : tt;
        x.drawImage(src, 0,0,ss.w,ss.h, px, py, tile, tile+1);
        // sunlit rim where open air is above / to the left
        if(!WALL(c,r-1)){ x.fillStyle='rgba(255,231,196,0.30)'; x.fillRect(px,py,tile,Math.max(1,tile*0.12)); }
        if(!WALL(c-1,r)){ x.fillStyle='rgba(255,231,196,0.16)'; x.fillRect(px,py,Math.max(1,tile*0.10),tile); }
      }
    }

    /* 4. the scarab coins */
    const cs=D.SLICES.coin, d=tile*0.86;
    for(const [c,r] of D.dots){
      const cx=X(c)+tile/2, cy=Y(r)+tile/2;
      x.save();
      x.globalAlpha=0.36; x.fillStyle='#170d07';
      x.beginPath(); x.ellipse(cx+tile*0.06, cy+tile*0.09, d*0.46, d*0.30,0,0,7); x.fill();
      x.globalAlpha=1;
      x.drawImage(T.coin, 0,0,cs.w,cs.h, cx-d/2, cy-d/2, d, d);
      x.restore();
    }

    /* 5. the GATE, volt — still the only object of its colour */
    const gx=X(13), gy=Y(1);
    x.save(); x.shadowColor='#00F0FF'; x.shadowBlur=tile*1.2;
    x.strokeStyle='#00F0FF'; x.lineWidth=Math.max(1.6,tile*0.15); x.lineCap='round';
    x.beginPath();
    x.moveTo(gx+tile*0.14, gy+tile);
    x.lineTo(gx+tile*0.14, gy+tile*0.40);
    x.quadraticCurveTo(gx+tile*0.5, gy-tile*0.18, gx+tile*0.86, gy+tile*0.40);
    x.lineTo(gx+tile*0.86, gy+tile);
    x.stroke(); x.restore();
    return cv;
  }

  out.appendChild(el('h2',null,'THE REAL 28x31 MAZE, PAINTED WITH THE GENERATED SANDSTONE'));
  out.appendChild(el('p','s','Wall top, wall front face, sand and the scarab coin are all sliced from the same 4K plate, so one light direction. '+
    'Every wall draws a lit TOP over a shadowed FRONT FACE, rows painted back to front. <b>The grid stays square</b> — each tile is a tile, '+
    'so UP on the d-pad is still up and collision never moves. The ground is darkened so the gold coins survive.'));
  const row=el('div','row');
  for(const [lab,cv] of [['desktop 23.6px tile',board(23.61,0.62)],['Pixel 7 14.0px tile',board(14.02,0.62)]]){
    const w=document.createElement('div'); w.appendChild(el('div','lab',lab)); w.appendChild(cv); row.appendChild(w);
  }
  out.appendChild(row);
  return 1;
})();
</script>`;

const server = createServer((q, r) => {
  if (q.url === '/plate.png') { r.writeHead(200, { 'Content-Type': 'image/png' }); return r.end(readFileSync(ROOT + 'output/ruin/topdown-A.png')); }
  r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(PAGE);
}).listen(PORT);

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 1700, height: 1200, deviceScaleFactor: 1 });
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
await p.evaluate(async () => await window.R);
await p.screenshot({ path: ROOT + 'output/ruin/BOARD-COMPOSITE.jpg', type: 'jpeg', quality: 93, fullPage: true });
await b.close(); server.close();
console.log('written: output/ruin/BOARD-COMPOSITE.jpg');
