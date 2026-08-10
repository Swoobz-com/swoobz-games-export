/* PREMIUM 2D BOARD — the style of concept-art/32-premium-2d.png, built
 * PROCEDURALLY on the real 28x31 grid.
 *
 * The point of this file is to settle a decision. The photoreal playset look
 * (30-relight-aligned) is gorgeous but an AI cannot hold the maze topology, so
 * shipping it means real 3D. This look is made entirely of Canvas2D primitives
 * — rounded rects, an offset shadow, a lighter top edge, gold discs — so it
 * ships today, at the exact grid, with no AI in the render path and no
 * alignment risk.
 *
 * Output: output/BOARD-2D.jpg   ·   node concept-board-2d.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const g = {};
new Function('window', readFileSync(ROOT + 'js/maze.js', 'utf8'))(g);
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
const DATA = JSON.stringify({ W, H, walls, dots, power, gate: Maze.GATE });

const html = `
<style>html,body{margin:0;background:#070b0f}canvas{display:block}</style>
<canvas id="c"></canvas>
<script>
const D = ${DATA};
const T = 40, PAD = 44, R = 13, LIFT = 5;   // tile, margin, corner radius, edge lift
const P = { floor:'#0a1015', mass:'#0e3038', body:'#1d6b78', lit:'#3fa3b0',
            gold:'#f0b542', goldHi:'#ffd98a', volt:'#00F0FF' };

const set = new Set(D.walls.map(w => w[1]*D.W + w[0]));
const WALL = (c,r) => c<0||c>=D.W||r<0||r>=D.H ? false : set.has(r*D.W+c);

/* Per-tile rounded rect, but a corner is only rounded where BOTH of its
 * neighbours are empty — that is what turns a grid of tiles into one
 * continuous slab with soft outer corners and clean inner junctions. */
function slabPath(x, ctx, c, r, px, py, grow) {
  const u = WALL(c,r-1), d = WALL(c,r+1), l = WALL(c-1,r), rt = WALL(c+1,r);
  const tl = (!u && !l) ? R : 0, tr = (!u && !rt) ? R : 0;
  const br = (!d && !rt) ? R : 0, bl = (!d && !l) ? R : 0;
  ctx.beginPath();
  ctx.roundRect(px - grow, py - grow, T + grow*2, T + grow*2, [tl,tr,br,bl]);
}

window.RENDER = (async () => {
  const cv = document.getElementById('c');
  cv.width = D.W*T + PAD*2; cv.height = D.H*T + PAD*2;
  const x = cv.getContext('2d');

  x.fillStyle = P.floor; x.fillRect(0,0,cv.width,cv.height);
  /* faint checker in the corridors, straight from the mockup */
  for (let r=0;r<D.H;r++) for (let c=0;c<D.W;c++) {
    if (WALL(c,r) || ((c+r)&1)) continue;
    x.fillStyle = 'rgba(255,255,255,0.014)';
    x.fillRect(PAD+c*T, PAD+r*T, T, T);
  }

  /* 1. DROP SHADOW — the whole wall union, offset down-right. */
  x.save(); x.globalAlpha = 0.55;
  for (const [c,r] of D.walls) {
    slabPath(x, x, c, r, PAD+c*T+7, PAD+r*T+9, 0);
    x.fillStyle = '#02060a'; x.fill();
  }
  x.restore();

  /* 2. THE MASS — a darker under-block, peeking below as thickness. */
  for (const [c,r] of D.walls) {
    slabPath(x, x, c, r, PAD+c*T, PAD+r*T+LIFT, 0);
    x.fillStyle = P.mass; x.fill();
  }
  /* 3. THE BODY — the block face itself. */
  for (const [c,r] of D.walls) {
    slabPath(x, x, c, r, PAD+c*T, PAD+r*T, 0);
    x.fillStyle = P.body; x.fill();
  }
  /* 4. THE LIT EDGE — a bright rim only where the block meets open air above
   *    or to the left, so one light direction reads across the whole board. */
  x.lineWidth = 3; x.strokeStyle = P.lit;
  for (const [c,r] of D.walls) {
    const px = PAD+c*T, py = PAD+r*T;
    if (!WALL(c,r-1)) { x.beginPath(); x.moveTo(px + (WALL(c-1,r)?0:R), py+1.5); x.lineTo(px+T - (WALL(c+1,r)?0:R), py+1.5); x.stroke(); }
    if (!WALL(c-1,r)) { x.beginPath(); x.moveTo(px+1.5, py + (WALL(c,r-1)?0:R)); x.lineTo(px+1.5, py+T - (WALL(c,r+1)?0:R)); x.stroke(); }
    if (!WALL(c,r-1) && !WALL(c-1,r)) { x.beginPath(); x.arc(px+R+1, py+R+1, R-0.5, Math.PI, Math.PI*1.5); x.stroke(); }
  }

  /* 5. COINS — a gold disc with one lighter slash, exactly as in the mockup. */
  function coin(cx, cy, rad) {
    x.beginPath(); x.arc(cx, cy+2, rad, 0, 7); x.fillStyle='rgba(0,0,0,0.45)'; x.fill();
    x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fillStyle=P.gold; x.fill();
    x.save(); x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.clip();
    x.strokeStyle = P.goldHi; x.lineWidth = rad*0.45; x.beginPath();
    x.moveTo(cx-rad*0.7, cy+rad*0.5); x.lineTo(cx+rad*0.5, cy-rad*0.7); x.stroke();
    x.restore();
  }
  for (const [c,r] of D.dots) coin(PAD+c*T+T/2, PAD+r*T+T/2, T*0.20);
  for (const [c,r] of D.power) coin(PAD+c*T+T/2, PAD+r*T+T/2, T*0.32);

  /* 6. THE GATE — neon arch. It must never read as a collectible, so it is the
   *    only volt object and it is drawn as furniture, not as a pickup. */
  const gx = PAD + D.gate.col*T + T/2, gy = PAD + D.gate.row*T + T;
  x.save(); x.shadowColor = P.volt; x.shadowBlur = 26;
  x.strokeStyle = P.volt; x.lineWidth = 7; x.lineCap = 'round';
  x.beginPath(); x.moveTo(gx-T*0.62, gy); x.lineTo(gx-T*0.62, gy-T*0.72);
  x.arc(gx, gy-T*0.72, T*0.62, Math.PI, 0); x.lineTo(gx+T*0.62, gy); x.stroke();
  x.restore();

  return cv.toDataURL('image/jpeg', 0.94);
})();
</script>`;

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1400 });
await page.setContent(html, { waitUntil: 'load' });
const url = await page.evaluate(async () => await window.RENDER);
await browser.close();
writeFileSync(ROOT + 'output/BOARD-2D.jpg', Buffer.from(url.split(',')[1], 'base64'));
console.log('written: output/BOARD-2D.jpg');
