/* Depth-treatment concepts for SWOOBAH MAN, rendered on the REAL 28x31 maze
 * and the REAL palette — so this is a proposal you can judge, not a mood board.
 *
 * Renders four panels and screenshots them:
 *   A  FLAT              what ships today
 *   B  EXTRUDED SLABS    the recommendation — dimension inside the pixel budget
 *   C  DEEP TILT         axonometric, for comparison
 *   D  THE CABINET       where the plush mascot actually belongs
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/js/';
const ART = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/photo_2026-05-11_21-04-55.jpg';
const g = {};
new Function('window', readFileSync(ROOT + 'maze.js', 'utf8'))(g);
const Maze = g.SwoobahMaze;
const grid = Maze.build();
const W = Maze.W, H = Maze.H;

const walls = [], dots = [], power = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  const k = r * W + c;
  if (Maze.isWall(grid, c, r)) walls.push([c, r]);
  else if (grid.power[k]) power.push([c, r]);
  else if (grid.orbs[k]) dots.push([c, r]);
}
const mascot = 'data:image/jpeg;base64,' + readFileSync(ART).toString('base64');

const DATA = JSON.stringify({ W, H, walls, dots, power, gate: Maze.GATE, spawn: Maze.PLAYER_SPAWN });

const html = `
<style>
  @import url('https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;600;700&display=swap');
  :root{--room:#07090d;--plate:#0b0e14;--edge:#161b25;--text:#E8ECF1;--dim:#9AA3B2;--gold:#f0b542;--volt:#00F0FF}
  *{box-sizing:border-box}
  body{margin:0;background:var(--room);color:var(--text);font-family:Geist,system-ui,sans-serif;padding:28px 32px}
  h1{font-size:15px;letter-spacing:.18em;text-transform:uppercase;margin:0 0 4px;font-weight:500}
  .sub{font-size:12px;color:var(--dim);margin:0 0 22px}
  .row{display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap}
  .panel{background:var(--plate);border:1px solid var(--edge);border-radius:10px;padding:14px}
  .cap{font-family:'Geist Mono',monospace;font-size:10px;letter-spacing:.14em;color:var(--dim);text-transform:uppercase;margin:0 0 9px}
  .cap b{color:var(--gold);font-weight:600}
  .note{font-size:11px;color:var(--dim);line-height:1.5;margin:9px 0 0;max-width:330px}
  canvas{display:block;image-rendering:pixelated;border-radius:3px}
</style>
<h1>Swoobah Man — board depth, on the real maze</h1>
<p class="sub">28×31 topology, real palette, integer pixels. Same tile grid and same collision in every panel — only the drawing changes.</p>
<div class="row" id="row"></div>
<script>
const D = ${DATA};
const PAL = { bg:'#000000', wallMass:'#071F23', wall:'#126873', wallLit:'#1A96A6',
              orb:'#f0b542', power:'#f5d98a', gate:'#00F0FF', player:'#00F0FF' };
const T = 8, S = 4;  // tile px, display scale

function mk(title, note, draw){
  const p = document.createElement('div'); p.className='panel';
  const cap = document.createElement('p'); cap.className='cap'; cap.innerHTML=title;
  const cv = document.createElement('canvas');
  cv.width = D.W*T*S; cv.height = (D.H*T+6)*S;
  cv.style.width = (D.W*T*S/2)+'px';
  const x = cv.getContext('2d'); x.imageSmoothingEnabled=false; x.scale(S,S);
  x.fillStyle=PAL.bg; x.fillRect(0,0,cv.width,cv.height);
  draw(x);
  const n = document.createElement('p'); n.className='note'; n.textContent=note;
  p.appendChild(cap); p.appendChild(cv); p.appendChild(n);
  document.getElementById('row').appendChild(p);
}
const isWall=(c,r)=>D.walls.some(w=>w[0]===c&&w[1]===r);
const wallSet=new Set(D.walls.map(w=>w[1]*D.W+w[0]));
const WALL=(c,r)=> c<0||c>=D.W||r<0||r>=D.H ? false : wallSet.has(r*D.W+c);

function pickups(x, lift){
  for(const [c,r] of D.dots){ x.fillStyle=PAL.orb; x.fillRect(c*T+3, r*T+3-lift, 2,2); }
  for(const [c,r] of D.power){ x.fillStyle=PAL.power; x.fillRect(c*T+2, r*T+2-lift, 4,4); }
  x.fillStyle=PAL.gate; x.fillRect(D.gate.col*T+1, D.gate.row*T+1-lift, 6,6);
}

/* ---------- A. FLAT — the current lattice look ---------- */
mk('A · <b>FLAT</b> — ships today', 'One mid-value stroke per wall. Reads as a diagram: correct, legible, and with no physical presence. The board is a floor plan.', (x)=>{
  x.strokeStyle=PAL.wall; x.lineWidth=1;
  for(const [c,r] of D.walls){
    x.strokeRect(c*T+0.5, r*T+0.5, T-1, T-1);
  }
  pickups(x,0);
});

/* ---------- B. EXTRUDED SLABS — the recommendation ---------- */
/* Uses the THREE wall steps the palette already defines: lit top face, body,
 * shadowed mass. Light from top-left, one direction, everywhere. */
mk('B · <b>EXTRUDED SLABS</b> — recommended', 'The three wall values already in PAL become a top face, a body and a shadowed base. Blocks with real thickness; light from top-left. Same 8px grid, same collision, still integer pixels — so the engine, the math and the hardware-limits defence are all untouched.', (x)=>{
  const Hh = 3;  // extrusion in px
  // shadow cast into the corridor below-right of each block
  for(const [c,r] of D.walls){
    if(!WALL(c, r+1)){ x.fillStyle='rgba(0,0,0,0.55)'; x.fillRect(c*T+1, r*T+T-Hh+2, T, 3); }
  }
  for(const [c,r] of D.walls){
    const px=c*T, py=r*T-Hh;
    // front/side face (the thickness you can see)
    x.fillStyle=PAL.wallMass; x.fillRect(px, py+T-Hh, T, Hh+Hh);
    // top face
    x.fillStyle=PAL.wall; x.fillRect(px, py, T, T-Hh+1);
    // lit top edge — only where nothing sits above, so light stays directional
    if(!WALL(c,r-1)){ x.fillStyle=PAL.wallLit; x.fillRect(px, py, T, 1); }
    if(!WALL(c-1,r)){ x.fillStyle=PAL.wallLit; x.fillRect(px, py, 1, T-Hh+1); }
  }
  pickups(x,Hh);
});

/* ---------- C. DEEP TILT — axonometric ---------- */
mk('C · <b>DEEP TILT</b> — for comparison', 'Full axonometric shear with taller walls. Most dimensional, and the most dangerous: "up" on the d-pad stops being up on screen, and pursuit lines get hard to read at a glance in a game where reading them fast is the whole skill.', (x)=>{
  const Hh=6, SH=0.42;
  const proj=(c,r)=>[c*T + (D.H-r)*SH*2, r*T*0.72];
  for(const [c,r] of D.walls){
    const [px,py]=proj(c,r);
    x.fillStyle=PAL.wallMass; x.fillRect(px, py+2, T, T*0.72+Hh);
    x.fillStyle=PAL.wall;     x.fillRect(px, py-Hh+2, T, T*0.72+1);
    if(!WALL(c,r-1)){ x.fillStyle=PAL.wallLit; x.fillRect(px, py-Hh+2, T, 1); }
  }
  for(const [c,r] of D.dots){ const [px,py]=proj(c,r); x.fillStyle=PAL.orb; x.fillRect(px+3, py-Hh+4, 2,2); }
  for(const [c,r] of D.power){ const [px,py]=proj(c,r); x.fillStyle=PAL.power; x.fillRect(px+2, py-Hh+3, 4,4); }
  const [gx,gy]=proj(D.gate.col,D.gate.row); x.fillStyle=PAL.gate; x.fillRect(gx+1, gy-Hh+3, 6,6);
});
</script>

<div style="height:34px"></div>
<h1>Where the plush actually belongs</h1>
<p class="sub">The register problem, and the one answer that makes both halves stronger.</p>
<div class="row">
  <div class="panel" style="max-width:760px">
    <p class="cap">D · <b>THE CABINET</b> — 1980 arcade logic</p>
    <div style="display:flex;gap:0;align-items:stretch;background:#04060a;border-radius:8px;overflow:hidden;border:1px solid #10151d">
      <div style="width:200px;background:linear-gradient(160deg,#0d1520,#05080d);display:flex;align-items:flex-end;justify-content:center;padding:10px 6px 8px;border-right:1px solid #10151d">
        <img src="${mascot}" style="width:100%;border-radius:5px;display:block">
      </div>
      <div style="flex:1;padding:16px 18px;display:flex;flex-direction:column;gap:10px">
        <div style="font-family:'Geist Mono',monospace;font-size:10px;letter-spacing:.2em;color:#9AA3B2">MARQUEE / SIDE ART — photoreal plush</div>
        <div style="background:#000;border-radius:4px;padding:10px;display:flex;justify-content:center">
          <canvas id="mini" style="image-rendering:pixelated"></canvas>
        </div>
        <div style="font-family:'Geist Mono',monospace;font-size:10px;letter-spacing:.2em;color:#9AA3B2">THE CRT — 224×288, 8px sprites</div>
      </div>
    </div>
    <p class="note" style="max-width:none">A 1980 cabinet had lush airbrushed side art and blocky sprites on the screen, and nobody found that incoherent — the art is the character, the sprite is the machine's rendering of him. That split already exists here as a settled decision (pixel CRT = the game, DOM chassis = the cabinet). So the plush is not a competing style; it is the same character at cabinet resolution, and it explains the pixels rather than fighting them.</p>
  </div>
</div>
<script>
(function(){
  const cv=document.getElementById('mini'); const S2=3;
  cv.width=D.W*T*S2; cv.height=D.H*T*S2; cv.style.width=(D.W*T*S2/2.4)+'px';
  const x=cv.getContext('2d'); x.imageSmoothingEnabled=false; x.scale(S2,S2);
  x.fillStyle='#000'; x.fillRect(0,0,cv.width,cv.height);
  const Hh=3;
  for(const [c,r] of D.walls){
    const px=c*T, py=r*T-Hh;
    x.fillStyle=PAL.wallMass; x.fillRect(px, py+T-Hh, T, Hh*2);
    x.fillStyle=PAL.wall;     x.fillRect(px, py, T, T-Hh+1);
    if(!WALL(c,r-1)){ x.fillStyle=PAL.wallLit; x.fillRect(px, py, T, 1); }
  }
  for(const [c,r] of D.dots){ x.fillStyle=PAL.orb; x.fillRect(c*T+3, r*T+3-Hh, 2,2); }
  x.fillStyle=PAL.gate; x.fillRect(D.gate.col*T+1, D.gate.row*T+1-Hh, 6,6);
})();
</script>
`;

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1560, height: 1200, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: 'docs/BOARD-DEPTH.png', fullPage: true });
await browser.close();
console.log('written: shots-concept/board-depth.png');
