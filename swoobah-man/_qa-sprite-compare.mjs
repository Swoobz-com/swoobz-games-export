/* VECTOR vs PIXEL draft, both at the SHIPPED tile sizes, on the real board.
 * The photoreal plush failed this exact test; these two get judged the same way.
 *
 * Two details that decide the comparison and are easy to get wrong:
 *  - the pixel sheet must downscale with imageSmoothingEnabled = FALSE, or it
 *    turns to mush and the test slanders it;
 *  - the vector sheet carries a desaturated-magenta drop-shadow ellipse that a
 *    naive magenta key leaves behind as a grey blob, so the key has to reach it.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5195;
let PAGE = '';
const server = createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (rel === 'p.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(PAGE); }
  let b; try { b = readFileSync(ROOT + rel); } catch { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': 'image/png' }); res.end(b);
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
h2{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#9AA3B2;margin:14px 0 6px;font-weight:500}
h2 b{color:#f0b542;font-weight:600}
.grid{display:grid;grid-template-columns:auto auto;gap:8px 30px;padding:14px 20px 24px;align-items:start}
canvas{display:block;border-radius:5px}</style>
<div class="grid" id="grid"></div>
<script>
const D = ${D};
const P = { floor:'#0a1015', mass:'#0e3038', body:'#1d6b78', lit:'#42a8b0', gold:'#f0b542' };
const set = new Set(D.walls.map(w=>w[1]*D.W+w[0]));
const WALL=(c,r)=>c<0||c>=D.W||r<0||r>=D.H?false:set.has(r*D.W+c);
const load=(s)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=s;});

/* Magenta key. Reaches the desaturated shadow ellipse too: any pixel whose red
 * and blue both clearly exceed green is backdrop, however dark it is. */
function keyMagenta(img){
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(img,0,0);
  const d=x.getImageData(0,0,c.width,c.height),p=d.data;
  for(let i=0;i<p.length;i+=4){
    const r=p[i],gg=p[i+1],b=p[i+2];
    if(r>60 && b>60 && gg < Math.min(r,b)*0.72) p[i+3]=0;
  }
  x.putImageData(d,0,0);return c;
}
function bbox(cv,x0,x1,yMax){
  const x=cv.getContext('2d'),d=x.getImageData(0,0,cv.width,cv.height).data;
  let a=1e9,b=1e9,c2=-1,e=-1;
  for(let y=0;y<(yMax||cv.height);y++)for(let xx=(x0|0);xx<(x1|0);xx++){
    if(d[(y*cv.width+xx)*4+3]>40){if(xx<a)a=xx;if(xx>c2)c2=xx;if(y<b)b=y;if(y>e)e=y;}}
  return {x:a,y:b,w:c2-a,h:e-b};
}

window.R=(async()=>{
  const sheets = {
    VECTOR: { img: await load('http://127.0.0.1:${PORT}/output/sprites/50-vector-draft.png'), smooth: true,  yCut: 1.0 },
    /* the pixel sheet has a hard black ground line across the very bottom —
     * exclude it or every bbox grows to the full sheet height */
    PIXEL:  { img: await load('http://127.0.0.1:${PORT}/output/sprites/51-pixel-draft.png'), smooth: false, yCut: 0.93 },
  };
  for (const k in sheets){
    const s = sheets[k];
    s.keyed = keyMagenta(s.img);
    const q = s.keyed.width/4, yMax = s.keyed.height*s.yCut;
    s.views = []; for(let i=0;i<4;i++) s.views.push(bbox(s.keyed, i*q, (i+1)*q, yMax));
  }

  function board(tile, label, sheet){
    const s = sheets[sheet], PADp = 8;
    const cv=document.createElement('canvas');
    cv.width=D.W*tile+PADp*2; cv.height=D.H*tile+PADp*2;
    const x=cv.getContext('2d');
    x.fillStyle=P.floor;x.fillRect(0,0,cv.width,cv.height);
    for(const [c,r] of D.walls){
      const px=PADp+c*tile, py=PADp+r*tile;
      x.fillStyle=P.mass; x.fillRect(px,py+tile*0.12,tile,tile);
      x.fillStyle=P.body; x.fillRect(px,py,tile,tile);
      if(!WALL(c,r-1)){x.fillStyle=P.lit;x.fillRect(px,py,tile,Math.max(1,tile*0.07));}
    }
    for(const [c,r] of D.dots){x.beginPath();x.arc(PADp+c*tile+tile/2,PADp+r*tile+tile/2,tile*0.19,0,7);x.fillStyle=P.gold;x.fill();}
    x.imageSmoothingEnabled = s.smooth;            // <- decides whether pixel art survives
    x.imageSmoothingQuality = 'high';
    const cast=[{v:0,c:13,r:25},{v:1,c:6,r:8},{v:2,c:21,r:14},{v:3,c:9,r:20},{v:0,c:16,r:5},{v:2,c:4,r:17}];
    for(const t of cast){
      const v=s.views[t.v], hgt=tile*1.9, w=hgt*(v.w/v.h);
      x.drawImage(s.keyed, v.x, v.y, v.w, v.h,
        Math.round(PADp+t.c*tile+tile/2-w/2), Math.round(PADp+t.r*tile+tile-hgt), Math.round(w), Math.round(hgt));
    }
    const wrap=document.createElement('div');
    const h=document.createElement('h2'); h.innerHTML=label;
    wrap.appendChild(h); wrap.appendChild(cv);
    document.getElementById('grid').appendChild(wrap);
  }
  board(23.61,'<b>VECTOR</b> — desktop, 23.6px tile','VECTOR');
  board(23.61,'<b>PIXEL</b> — desktop, 23.6px tile','PIXEL');
  board(14.02,'<b>VECTOR</b> — Pixel 7, 14.0px tile','VECTOR');
  board(14.02,'<b>PIXEL</b> — Pixel 7, 14.0px tile','PIXEL');
  await new Promise(r=>setTimeout(r,150));
  return 1;
})();
</script>`;

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1560, height: 1400, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${PORT}/p.html`, { waitUntil: 'networkidle0' });
await page.evaluate(async () => await window.R);
await page.screenshot({ path: ROOT + 'output/sprites/DRAFT-COMPARE.png', fullPage: true });
await browser.close();
server.close();
console.log('written: output/sprites/DRAFT-COMPARE.png');
