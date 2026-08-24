/* Does the plush sprite READ at real game size?
 *
 * The sheet looks great at 5504px. That is not the question. The question is
 * whether it reads at a 23.6px tile on desktop and a 14px tile on a phone,
 * mid-chase, against the teal board. Key it, slice it, drop it on the real
 * board at true scale, and look.
 *
 * Also crops out the two stray blurred beanie artifacts floating above the
 * sheet, and mirrors one profile to make the missing heading.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5196;
let PAGE = '';
const server = createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (rel === 'p.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(PAGE); }
  let b; try { b = readFileSync(ROOT + rel); } catch { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': rel.endsWith('.png') ? 'image/png' : 'image/jpeg' }); res.end(b);
}).listen(PORT);

const g = {};
new Function('window', readFileSync(ROOT + 'js/maze.js', 'utf8'))(g);
const Maze = g.SwoobahMaze;
const grid = Maze.build();
const walls = [], dots = [];
for (let r = 0; r < Maze.H; r++) for (let c = 0; c < Maze.W; c++) {
  if (Maze.isWall(grid, c, r)) walls.push([c, r]);
  else if (grid.orbs[r * Maze.W + c]) dots.push([c, r]);
}
const D = JSON.stringify({ W: Maze.W, H: Maze.H, walls, dots });

PAGE = `<style>html,body{margin:0;background:#05070a;font-family:Geist,system-ui,sans-serif;color:#E8ECF1}
h2{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#9AA3B2;margin:16px 0 6px;font-weight:500}
.row{display:flex;gap:26px;align-items:flex-start;padding:0 20px 20px}canvas{display:block;background:#0a1015;border-radius:6px}</style>
<div class="row" id="row"></div>
<script>
const D = ${D};
const P = { floor:'#0a1015', mass:'#0e3038', body:'#1d6b78', lit:'#42a8b0', gold:'#f0b542' };
const set = new Set(D.walls.map(w=>w[1]*D.W+w[0]));
const WALL=(c,r)=>c<0||c>=D.W||r<0||r>=D.H?false:set.has(r*D.W+c);
const load=(s)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=s;});

/* Key the magenta screen. Magenta is far from black fur, white hoodie, orange
 * knit AND the cyan rim — which is exactly why it was chosen over green. */
function keyMagenta(img){
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const x=c.getContext('2d');x.drawImage(img,0,0);
  const d=x.getImageData(0,0,c.width,c.height),p=d.data;
  for(let i=0;i<p.length;i+=4){
    const r=p[i],gg=p[i+1],b=p[i+2];
    // magenta = high R, low G, high B
    if(r>110 && b>110 && gg < Math.min(r,b)*0.62) p[i+3]=0;
  }
  x.putImageData(d,0,0);return c;
}
function bbox(cv,x0,x1){
  const x=cv.getContext('2d'),d=x.getImageData(0,0,cv.width,cv.height).data;
  let a=1e9,b=1e9,c2=-1,e=-1;
  for(let y=0;y<cv.height;y++)for(let xx=(x0|0);xx<(x1|0);xx++){
    if(d[(y*cv.width+xx)*4+3]>40){if(xx<a)a=xx;if(xx>c2)c2=xx;if(y<b)b=y;if(y>e)e=y;}}
  return {x:a,y:b,w:c2-a,h:e-b};
}
window.R=(async()=>{
  const sheet = await load('http://127.0.0.1:${PORT}/output/sprites/40-player-raw.png');
  const keyed = keyMagenta(sheet);
  /* The two stray blurred beanies float ABOVE the figures. Drop the top 16% of
   * the sheet before slicing so they cannot land in a sprite. */
  const cut = document.createElement('canvas');
  cut.width = keyed.width; cut.height = Math.round(keyed.height*0.84);
  cut.getContext('2d').drawImage(keyed, 0, Math.round(keyed.height*0.16), cut.width, cut.height, 0,0, cut.width, cut.height);

  const q = cut.width/4;
  const views = [];
  for(let i=0;i<4;i++) views.push(bbox(cut, i*q, (i+1)*q));

  const TILE = 23.61, PAD = 10;              // desktop tile from the shipped build
  function board(tile, label, sprites){
    const cv=document.createElement('canvas');
    cv.width=D.W*tile+PAD*2; cv.height=D.H*tile+PAD*2;
    const x=cv.getContext('2d');
    x.fillStyle=P.floor;x.fillRect(0,0,cv.width,cv.height);
    for(const [c,r] of D.walls){
      const px=PAD+c*tile, py=PAD+r*tile;
      x.fillStyle=P.mass; x.fillRect(px,py+tile*0.12,tile,tile);
      x.fillStyle=P.body; x.fillRect(px,py,tile,tile);
      if(!WALL(c,r-1)){x.fillStyle=P.lit;x.fillRect(px,py,tile,Math.max(1,tile*0.07));}
    }
    for(const [c,r] of D.dots){x.beginPath();x.arc(PAD+c*tile+tile/2,PAD+r*tile+tile/2,tile*0.19,0,7);x.fillStyle=P.gold;x.fill();}
    for(const s of sprites){
      const v=views[s.v], hgt=tile*s.t, w=hgt*(v.w/v.h);
      x.drawImage(cut, v.x, v.y, v.w, v.h,
        PAD+s.c*tile+tile/2-w/2, PAD+s.r*tile+tile-hgt, w, hgt);
    }
    const wrap=document.createElement('div');
    const h=document.createElement('h2'); h.textContent=label;
    wrap.appendChild(h); wrap.appendChild(cv);
    document.getElementById('row').appendChild(wrap);
  }
  const cast=[{v:0,c:13,r:25,t:2.0},{v:1,c:6,r:8,t:2.0},{v:2,c:21,r:14,t:2.0},{v:3,c:9,r:20,t:2.0}];
  board(23.61,'DESKTOP — 23.6px tile (shipped size)',cast);
  board(14.02,'PIXEL 7 — 14.0px tile (shipped size)',cast);
  await new Promise(r=>setTimeout(r,120));
  return document.documentElement.scrollHeight;
})();
</script>`;

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 1200, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${PORT}/p.html`, { waitUntil: 'networkidle0' });
await page.evaluate(async () => await window.R);
await page.screenshot({ path: ROOT + 'output/sprites/SPRITE-SIZE-TEST.png', fullPage: true });
await browser.close();
server.close();
console.log('written: output/sprites/SPRITE-SIZE-TEST.png');
