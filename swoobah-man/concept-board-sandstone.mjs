/* SANDSTONE RUIN — the real 28x31 maze, rendered three ways, so the 3D question
 * is settled by looking rather than by arguing.
 *
 * Panel 1  CURRENT teal, as shipped                       (the control)
 * Panel 2  SANDSTONE + DEEP EXTRUSION, grid stays square  (the recommendation)
 * Panel 3  SANDSTONE + CAMERA TILT, as the reference      (the cost, shown)
 *
 * Everything is drawn from the REAL topology and the DERIVED palette
 * (_qa-sandstone.mjs), so this is a proposal that can be judged, not a mood
 * board. Zero credits — the board is procedural.
 *
 * Output: output/BOARD-SANDSTONE.jpg
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5202;

const g = {};
new Function('window', readFileSync(ROOT + 'js/maze.js', 'utf8'))(g);
const Maze = g.SwoobahMaze;
const grid = Maze.build();
const walls = [], dots = [];
for (let r = 0; r < Maze.H; r++) for (let c = 0; c < Maze.W; c++) {
  if (Maze.isWall(grid, c, r)) walls.push([c, r]);
  else if (grid.orbs[r * Maze.W + c]) dots.push([c, r]);
}

/* TEAL = shipped. SAND = derived by _qa-sandstone.mjs against the three laws. */
const TEAL = { floor: '#081a23', pit: '#01070b', wallMass: '#0f4a55', wall: '#17727d', wallLit: '#42a8b0', gold: '#f0b542', volt: '#00F0FF' };
const SAND = { floor: '#312119', pit: '#180f0a', wallMass: '#6c4f34', wall: '#926c4a', wallLit: '#b0957a', gold: '#f0b542', volt: '#00F0FF' };

const DATA = JSON.stringify({ W: Maze.W, H: Maze.H, walls, dots, TEAL, SAND });

const PAGE = `<style>
html,body{margin:0;background:#0a0c10;font-family:Geist,system-ui,-apple-system,sans-serif;color:#E8ECF1}
.wrap{padding:14px 20px 26px}
h2{font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:#f0b542;margin:20px 0 3px;font-weight:600}
p.s{font-size:11.5px;color:#9AA3B2;margin:0 0 9px;max-width:1180px;line-height:1.55}
p.s b{color:#E8ECF1;font-weight:600}
.row{display:flex;gap:26px;align-items:flex-start;flex-wrap:wrap}
canvas{display:block;border-radius:5px}
.lab{font-size:9.5px;letter-spacing:.13em;text-transform:uppercase;color:#6b7583;margin:7px 0 4px}
hr{border:0;border-top:1px solid #171f28;margin:18px 0 0}
</style><div id="out" class="wrap"></div><script>
const D=${DATA};
const set=new Set(D.walls.map(w=>w[1]*D.W+w[0]));
const WALL=(c,r)=>c<0||c>=D.W||r<0||r>=D.H?false:set.has(r*D.W+c);
const out=document.getElementById('out');
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e;};

/* One board. ext = wall height as a fraction of a tile (0 = flat, the shipped
 * look). tilt = vertical squash of the whole grid; 1 keeps every tile square,
 * which is what keeps UP on the d-pad pointing UP on screen. */
function board(P, tile, ext, tilt, glyphs){
  const pad=Math.round(tile*1.6), lift=Math.round(tile*ext);
  const cv=document.createElement('canvas');
  cv.width=D.W*tile+pad*2;
  cv.height=Math.round(D.H*tile*tilt)+pad*2+lift;
  const x=cv.getContext('2d');
  const TY=(r)=>pad+lift+r*tile*tilt;                 // top of tile row r

  x.fillStyle=P.floor; x.fillRect(0,0,cv.width,cv.height);

  /* the dots first — they lie ON the floor, so anything extruded must be able
   * to cast shadow over them */
  for(const [c,r] of D.dots){
    const cx=pad+c*tile+tile/2, cy=TY(r)+tile*tilt/2;
    x.beginPath(); x.arc(cx,cy,tile*0.155,0,7);
    x.fillStyle=P.gold; x.fill();
  }

  /* Draw row by row, TOP TO BOTTOM, so a lower block's extrusion correctly
   * overlaps the one behind it. That ordering IS the depth. */
  for(let r=0;r<D.H;r++){
    for(let c=0;c<D.W;c++){
      if(!WALL(c,r)) continue;
      const px=pad+c*tile, py=TY(r), th=tile*tilt;

      if(lift>0){
        // cast shadow into the corridor below the block
        if(!WALL(c,r+1)){
          x.fillStyle=P.pit; x.globalAlpha=0.55;
          x.fillRect(px, py+th, tile, Math.round(lift*0.75));
          x.globalAlpha=1;
        }
        // the SIDE face — only visible where the tile below is open
        if(!WALL(c,r+1)){
          x.fillStyle=P.wallMass;
          x.fillRect(px, py+th-1, tile, lift);
          // a warmer band right under the top edge: bounced light
          x.fillStyle=P.wall; x.globalAlpha=0.35;
          x.fillRect(px, py+th-1, tile, Math.max(1,lift*0.28));
          x.globalAlpha=1;
        }
      }
      // the TOP face
      x.fillStyle=P.wall;
      x.fillRect(px, py, tile, th+ (lift>0?1:0));
      // lit rim where open air is above
      if(!WALL(c,r-1)){ x.fillStyle=P.wallLit; x.fillRect(px,py,tile,Math.max(1,th*0.16)); }
      // side rim on the light side
      if(!WALL(c-1,r)){ x.fillStyle=P.wallLit; x.globalAlpha=0.5; x.fillRect(px,py,Math.max(1,tile*0.10),th); x.globalAlpha=1; }

      // carved glyph flecks, the reference's relief detail
      if(glyphs && th>7 && ((c*7+r*13)%5===0)){
        x.fillStyle=P.wallMass; x.globalAlpha=0.45;
        const gx=px+tile*0.28, gy=py+th*0.34;
        x.fillRect(gx,gy,Math.max(1,tile*0.16),Math.max(1,th*0.10));
        x.fillRect(gx,gy+th*0.26,Math.max(1,tile*0.30),Math.max(1,th*0.10));
        x.globalAlpha=1;
      }
    }
  }

  /* the GATE — row 1 col 13, volt, the one thing that must never read as
   * anything else on this board */
  const gx=pad+13*tile, gy=TY(1);
  x.strokeStyle=P.volt; x.lineWidth=Math.max(1.5,tile*0.13);
  x.shadowColor=P.volt; x.shadowBlur=tile*0.8;
  x.beginPath();
  x.moveTo(gx+tile*0.12, gy+tile*tilt);
  x.lineTo(gx+tile*0.12, gy+tile*tilt*0.35);
  x.quadraticCurveTo(gx+tile*0.5, gy-tile*tilt*0.2, gx+tile*0.88, gy+tile*tilt*0.35);
  x.lineTo(gx+tile*0.88, gy+tile*tilt);
  x.stroke(); x.shadowBlur=0;
  return cv;
}

function panel(title, sub, kids){
  out.appendChild(el('h2',null,title));
  out.appendChild(el('p','s',sub));
  const row=el('div','row');
  for(const [lab,cv] of kids){ const w=document.createElement('div'); w.appendChild(el('div','lab',lab)); w.appendChild(cv); row.appendChild(w); }
  out.appendChild(row); out.appendChild(el('hr'));
}

panel('1 — CURRENT, as shipped',
 'Teal slabs, flat top-down. This is the control: every number in the game today was measured against this board.',
 [['desktop 23.6px tile', board(D.TEAL,23.61,0,1,false)],
  ['Pixel 7 14.0px tile', board(D.TEAL,14.02,0,1,false)]]);

panel('2 — SANDSTONE + DEEP EXTRUSION, grid stays square  <span style="color:#3DDC97">RECOMMENDED</span>',
 'The reference\\'s material, light and carved relief, with real wall HEIGHT and cast shadows into the corridors. '+
 '<b>Every tile stays square</b>, so UP on the d-pad is still up on screen and pursuit lines still read at a glance. '+
 'Palette derived against the three board laws: money 8.36:1, structure 3.28:1, GATE 2.16x.',
 [['desktop 23.6px tile', board(D.SAND,23.61,0.55,1,true)],
  ['Pixel 7 14.0px tile', board(D.SAND,14.02,0.55,1,true)]]);

panel('3 — SANDSTONE + CAMERA TILT, like the reference photo  <span style="color:#FF5D5D">THE COST</span>',
 'The same palette with the grid squashed to 0.62 vertically, which is what gives the reference its camera angle. '+
 'Look at what it does: <b>corridors running up-down get shorter than corridors running left-right</b>, the maze stops '+
 'being square, wall height eats more of the vertical corridors, and on the phone the whole board loses height. '+
 'This is the variant docs/BOARD-DEPTH.md rejected — "once the board shears, UP on the d-pad is no longer up on screen".',
 [['desktop 23.6px tile', board(D.SAND,23.61,0.75,0.62,true)],
  ['Pixel 7 14.0px tile', board(D.SAND,14.02,0.75,0.62,true)]]);

window.R=1;
</script>`;

const server = createServer((_q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(PAGE); }).listen(PORT);
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 1720, height: 1200, deviceScaleFactor: 1 });
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
await p.evaluate(() => window.R);
await p.screenshot({ path: ROOT + 'output/BOARD-SANDSTONE.jpg', type: 'jpeg', quality: 92, fullPage: true });
await b.close(); server.close();
console.log('written: output/BOARD-SANDSTONE.jpg');
