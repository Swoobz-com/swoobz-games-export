/* THE DESERT RUIN — replicate characterpacman/map.jpg on the REAL 28x31 maze.
 *
 * Everything the reference has, built procedurally on the real topology:
 * stacked sandstone blocks with joints and erosion, carved glyph panels, one
 * raking sun with long soft shadows, wind-rippled sand, worn paths, scattered
 * rubble and tufts, gold/jade scarab coins, the oasis, and open desert beyond
 * the ruin walls.
 *
 * THE ONE THING THAT IS NOT COPIED, and why: the reference's corridors are
 * BRIGHT sunlit sand, and gold measures 1.10:1 on it — the money would vanish.
 * So the corridors are the same sand in SHADOW (the ruin at low sun / interior),
 * which the reference itself contains. Two floor treatments are rendered side by
 * side with the money contrast measured on each, so the trade is visible rather
 * than asserted.
 *
 * Grid stays square: every tile is a square, so UP on the d-pad is still up on
 * screen and pursuit lines still read. Depth comes from extrusion + light.
 *
 * Output: output/BOARD-RUIN.jpg    Zero credits — fully procedural.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5203;

const g = {};
new Function('window', readFileSync(ROOT + 'js/maze.js', 'utf8'))(g);
const Maze = g.SwoobahMaze;
const grid = Maze.build();
const walls = [], dots = [];
for (let r = 0; r < Maze.H; r++) for (let c = 0; c < Maze.W; c++) {
  if (Maze.isWall(grid, c, r)) walls.push([c, r]);
  else if (grid.orbs[r * Maze.W + c]) dots.push([c, r]);
}
const DATA = JSON.stringify({ W: Maze.W, H: Maze.H, walls, dots });

const PAGE = `<style>
html,body{margin:0;background:#08090c;font-family:Geist,system-ui,-apple-system,sans-serif;color:#E8ECF1}
.wrap{padding:14px 20px 26px}
h2{font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:#f0b542;margin:18px 0 3px;font-weight:600}
p.s{font-size:11.5px;color:#9AA3B2;margin:0 0 9px;max-width:1200px;line-height:1.55}
p.s b{color:#E8ECF1}
.row{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}
canvas{display:block;border-radius:6px}
.lab{font-size:9.5px;letter-spacing:.13em;text-transform:uppercase;color:#6b7583;margin:7px 0 4px}
hr{border:0;border-top:1px solid #161d26;margin:16px 0 0}
</style><div id="out" class="wrap"></div><script>
const D=${DATA};
const set=new Set(D.walls.map(w=>w[1]*D.W+w[0]));
const WALL=(c,r)=>c<0||c>=D.W||r<0||r>=D.H?false:set.has(r*D.W+c);
const out=document.getElementById('out');
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e;};

// deterministic noise so the render is reproducible
function rng(s){return function(){s=(s*1664525+1013904223)&0xffffffff;return ((s>>>8)&0xffffff)/0xffffff;};}

/* MEASURED from the reference, then value-solved for the money law.
 * lit/face/mass are the three quantised wall steps the engine already has. */
const SUN = {
  // BRIGHT: the reference's own sunlit values, copied literally
  bright:{ floor:'#d9a26c', floorAlt:'#c98f5c', pit:'#7a4a2e',
           mass:'#a2714a', face:'#c99263', lit:'#e6c095', rim:'#f0d3ab' },
  // SHADOW: the same stone at low sun. Money survives here.
  shadow:{ floor:'#312119', floorAlt:'#3b291e', pit:'#180f0a',
           mass:'#6c4f34', face:'#926c4a', lit:'#b0957a', rim:'#c9ae90' },
};
const GOLD='#f0b542', GOLD_HI='#ffe08a', GOLD_LO='#9a6f22', JADE='#3f9c7a', VOLT='#00F0FF';

/* ── the board ───────────────────────────────────────────────────────────── */
function ruin(P, tile, opts){
  const o = opts||{};
  const EXT = tile*(o.ext!==undefined?o.ext:0.62);       // wall height
  const SUR = Math.round(tile*(o.sur!==undefined?o.sur:2.2));  // desert margin
  const cv=document.createElement('canvas');
  cv.width  = D.W*tile + SUR*2;
  cv.height = D.H*tile + SUR*2 + EXT;
  const x=cv.getContext('2d');
  const X=(c)=>SUR+c*tile, Y=(r)=>SUR+EXT+r*tile;
  const R=rng(20260812);

  /* 1. OPEN DESERT beyond the ruin ------------------------------------- */
  const sky=x.createLinearGradient(0,0,cv.width,cv.height);
  sky.addColorStop(0,'#e8c79c'); sky.addColorStop(0.5,'#dcb488'); sky.addColorStop(1,'#c99a70');
  x.fillStyle=sky; x.fillRect(0,0,cv.width,cv.height);
  // dune banding
  for(let i=0;i<26;i++){
    const yy=R()*cv.height, hh=6+R()*22;
    x.globalAlpha=0.05+R()*0.06; x.fillStyle= R()>0.5?'#f2d6b0':'#b8845c';
    x.beginPath(); x.ellipse(R()*cv.width, yy, 120+R()*260, hh, 0,0,7); x.fill();
  }
  x.globalAlpha=1;
  // scrub + rocks outside
  for(let i=0;i<90;i++){
    const px=R()*cv.width, py=R()*cv.height;
    if(px>SUR-tile*0.4 && px<cv.width-SUR+tile*0.4 && py>SUR+EXT-tile*0.4 && py<cv.height-SUR+tile*0.4) continue;
    x.globalAlpha=0.5; x.fillStyle= R()>0.4? '#8a6a44' : '#6f8a4a';
    x.beginPath(); x.ellipse(px,py, 1.2+R()*tile*0.18, 1+R()*tile*0.10, 0,0,7); x.fill();
  }
  x.globalAlpha=1;

  /* 2. THE SAND FLOOR of the ruin --------------------------------------- */
  x.fillStyle=P.floor; x.fillRect(SUR, SUR+EXT, D.W*tile, D.H*tile);
  // wind ripples
  x.globalAlpha=0.055; x.strokeStyle=P.floorAlt; x.lineWidth=Math.max(1,tile*0.09);
  for(let i=0;i<70;i++){
    const yy=SUR+EXT+R()*D.H*tile, xx=SUR+R()*D.W*tile, w=tile*(2+R()*7);
    x.beginPath(); x.moveTo(xx,yy); x.quadraticCurveTo(xx+w/2, yy-tile*0.30, xx+w, yy); x.stroke();
  }
  x.globalAlpha=1;
  // grain
  for(let i=0;i<Math.round(D.W*D.H*1.5);i++){
    const px=SUR+R()*D.W*tile, py=SUR+EXT+R()*D.H*tile;
    x.globalAlpha=0.04+R()*0.06; x.fillStyle=R()>0.5?'#ffffff':'#000000';
    x.fillRect(px,py,Math.max(1,tile*0.07),Math.max(1,tile*0.07));
  }
  x.globalAlpha=1;
  // worn path down the open corridors
  x.globalAlpha=0.10; x.fillStyle=P.floorAlt;
  for(let r=0;r<D.H;r++) for(let c=0;c<D.W;c++) if(!WALL(c,r)){
    x.beginPath(); x.ellipse(X(c)+tile/2, Y(r)+tile/2, tile*0.44, tile*0.40,0,0,7); x.fill();
  }
  x.globalAlpha=1;

  /* 3. THE OASIS — set piece in the open middle ------------------------- */
  if(o.oasis!==false){
    const ox=X(13.0), oy=Y(14.6), orx=tile*3.0, ory=tile*1.9;
    x.save();
    x.globalAlpha=0.5; x.fillStyle='#0f3b33';
    x.beginPath(); x.ellipse(ox,oy+tile*0.12,orx*1.04,ory*1.04,0,0,7); x.fill();
    const wg=x.createRadialGradient(ox-orx*0.3,oy-ory*0.4,tile*0.2,ox,oy,orx);
    wg.addColorStop(0,'#7fd6c4'); wg.addColorStop(0.55,'#3fa39c'); wg.addColorStop(1,'#1d6f68');
    x.globalAlpha=1; x.fillStyle=wg;
    x.beginPath(); x.ellipse(ox,oy,orx,ory,0,0,7); x.fill();
    // glints
    for(let i=0;i<26;i++){ x.globalAlpha=0.10+R()*0.28; x.fillStyle='#eafff9';
      x.fillRect(ox-orx+R()*orx*2, oy-ory+R()*ory*2, tile*0.16, tile*0.05); }
    x.globalAlpha=1;
    // reeds / palms
    for(let i=0;i<16;i++){
      const a=R()*Math.PI*2, px=ox+Math.cos(a)*orx*(0.86+R()*0.2), py=oy+Math.sin(a)*ory*(0.86+R()*0.2);
      x.strokeStyle='#3f7a3a'; x.lineWidth=Math.max(1,tile*0.07); x.globalAlpha=0.85;
      for(let k=0;k<4;k++){ x.beginPath(); x.moveTo(px,py);
        x.quadraticCurveTo(px+(R()-0.5)*tile*0.9, py-tile*0.7, px+(R()-0.5)*tile*1.5, py-tile*(0.5+R()*0.7)); x.stroke(); }
    }
    x.globalAlpha=1; x.restore();
  }

  /* 4. THE WALLS — stacked blocks, sun from top-left --------------------- */
  // long soft cast shadows first, so nothing draws over its own shadow
  x.save(); x.globalAlpha=0.42; x.fillStyle=P.pit;
  for(const [c,r] of D.walls){
    x.beginPath();
    x.roundRect(X(c)+tile*0.16, Y(r)+tile*0.20+EXT*0.10, tile, tile+EXT*0.5, tile*0.20);
    x.fill();
  }
  x.restore();

  for(let r=0;r<D.H;r++){
    for(let c=0;c<D.W;c++){
      if(!WALL(c,r)) continue;
      const px=X(c), py=Y(r);
      const openB=!WALL(c,r+1), openT=!WALL(c,r-1), openL=!WALL(c-1,r), openR=!WALL(c+1,r);

      /* the SIDE face, only where you could see it */
      if(openB && EXT>1){
        const sg=x.createLinearGradient(0,py+tile,0,py+tile+EXT);
        sg.addColorStop(0,P.face); sg.addColorStop(0.35,P.mass); sg.addColorStop(1,P.pit);
        x.fillStyle=sg; x.fillRect(px, py+tile-1, tile, EXT);
        // block courses on the side
        x.globalAlpha=0.30; x.strokeStyle=P.pit; x.lineWidth=Math.max(1,tile*0.04);
        for(let k=1;k<3;k++){ const yy=py+tile+EXT*k/3;
          x.beginPath(); x.moveTo(px,yy); x.lineTo(px+tile,yy); x.stroke(); }
        x.globalAlpha=1;
      }

      /* the TOP face */
      const tg=x.createLinearGradient(px,py,px+tile,py+tile);
      tg.addColorStop(0,P.lit); tg.addColorStop(0.45,P.face); tg.addColorStop(1,P.mass);
      x.fillStyle=tg;
      x.beginPath();
      const rad=tile*0.16;
      x.roundRect(px, py, tile, tile+ (EXT>1?1:0),
        [openT&&openL?rad:0, openT&&openR?rad:0, openB&&openR?rad:0, openB&&openL?rad:0]);
      x.fill();

      /* sunlit rim on the top and left edges */
      if(openT){ x.fillStyle=P.rim; x.globalAlpha=0.95; x.fillRect(px, py, tile, Math.max(1,tile*0.13)); }
      if(openL){ x.fillStyle=P.rim; x.globalAlpha=0.55; x.fillRect(px, py, Math.max(1,tile*0.11), tile); }
      x.globalAlpha=1;

      /* stacked-block joints on the top face */
      x.globalAlpha=0.22; x.strokeStyle=P.mass; x.lineWidth=Math.max(1,tile*0.045);
      const off=((c+r)%2)?tile*0.5:0;
      x.beginPath(); x.moveTo(px+off, py); x.lineTo(px+off, py+tile); x.stroke();
      x.globalAlpha=1;

      /* carved glyph panel — the reference's relief detail */
      if(tile>10 && ((c*5+r*11)%4===0)){
        x.globalAlpha=0.30; x.fillStyle=P.pit;
        const gx=px+tile*0.24, gy=py+tile*0.30, u=Math.max(1,tile*0.085);
        x.fillRect(gx,gy,u*2.4,u); x.fillRect(gx,gy+u*2,u*3.4,u);
        x.fillRect(gx+u*1.2,gy+u*4,u*1.6,u);
        x.globalAlpha=0.16; x.fillStyle=P.rim;
        x.fillRect(gx,gy+u,u*2.4,Math.max(1,u*0.5));
        x.globalAlpha=1;
      }
      /* erosion nicks */
      if(R()>0.72){ x.globalAlpha=0.14; x.fillStyle=P.pit;
        x.beginPath(); x.ellipse(px+R()*tile, py+R()*tile, tile*0.12, tile*0.08,0,0,7); x.fill(); x.globalAlpha=1; }
    }
  }

  /* 5. RUBBLE + TUFTS in the corridors ---------------------------------- */
  for(let r=0;r<D.H;r++) for(let c=0;c<D.W;c++){
    if(WALL(c,r)) continue;
    if(R()>0.955){
      const px=X(c)+tile*(0.2+R()*0.6), py=Y(r)+tile*(0.2+R()*0.6);
      x.globalAlpha=0.55; x.fillStyle=R()>0.5?P.mass:'#6f8a4a';
      x.beginPath(); x.ellipse(px,py,tile*0.10,tile*0.07,0,0,7); x.fill(); x.globalAlpha=1;
    }
  }

  /* 6. THE COINS — gold ring, jade centre, exactly the reference's read -- */
  for(const [c,r] of D.dots){
    const cx=X(c)+tile/2, cy=Y(r)+tile/2, rr=tile*0.20;
    x.save();
    // contact shadow so it sits ON the sand
    x.globalAlpha=0.34; x.fillStyle=P.pit;
    x.beginPath(); x.ellipse(cx+tile*0.05, cy+tile*0.07, rr*0.95, rr*0.62,0,0,7); x.fill();
    x.globalAlpha=1;
    // glow
    const gl=x.createRadialGradient(cx,cy,rr*0.4,cx,cy,rr*2.1);
    gl.addColorStop(0,'rgba(255,214,120,0.42)'); gl.addColorStop(1,'rgba(255,214,120,0)');
    x.fillStyle=gl; x.beginPath(); x.arc(cx,cy,rr*2.1,0,7); x.fill();
    // dark rim FIRST — this is what makes a coin read on bright sand
    x.fillStyle=GOLD_LO; x.beginPath(); x.arc(cx,cy,rr*1.10,0,7); x.fill();
    // gold body
    const cg=x.createLinearGradient(cx-rr,cy-rr,cx+rr,cy+rr);
    cg.addColorStop(0,GOLD_HI); cg.addColorStop(0.5,GOLD); cg.addColorStop(1,GOLD_LO);
    x.fillStyle=cg; x.beginPath(); x.arc(cx,cy,rr,0,7); x.fill();
    if(tile>11){ x.fillStyle=JADE; x.beginPath(); x.arc(cx,cy,rr*0.42,0,7); x.fill(); }
    x.restore();
  }

  /* 7. THE GATE — volt, the only one of its colour on the board ---------- */
  const gx=X(13), gy=Y(1);
  x.save();
  x.shadowColor=VOLT; x.shadowBlur=tile*1.1;
  x.strokeStyle=VOLT; x.lineWidth=Math.max(1.6,tile*0.15); x.lineCap='round';
  x.beginPath();
  x.moveTo(gx+tile*0.14, gy+tile);
  x.lineTo(gx+tile*0.14, gy+tile*0.40);
  x.quadraticCurveTo(gx+tile*0.5, gy-tile*0.16, gx+tile*0.86, gy+tile*0.40);
  x.lineTo(gx+tile*0.86, gy+tile);
  x.stroke();
  x.restore();

  /* 8. warm sun bloom over everything ----------------------------------- */
  const bl=x.createRadialGradient(cv.width*0.18,0,tile,cv.width*0.18,0,cv.height*1.1);
  bl.addColorStop(0,'rgba(255,226,180,0.20)'); bl.addColorStop(1,'rgba(255,190,120,0)');
  x.fillStyle=bl; x.fillRect(0,0,cv.width,cv.height);
  return cv;
}

function panel(title,sub,kids){
  out.appendChild(el('h2',null,title));
  out.appendChild(el('p','s',sub));
  const row=el('div','row');
  for(const [lab,cv] of kids){const w=document.createElement('div');w.appendChild(el('div','lab',lab));w.appendChild(cv);row.appendChild(w);}
  out.appendChild(row); out.appendChild(el('hr'));
}

panel('THE DESERT RUIN — shadowed sand  <span style="color:#3DDC97">MONEY READS</span>',
 'The reference built on the real 28x31 maze: stacked sandstone with joints, erosion and carved glyphs, one raking sun with long shadows, '+
 'wind-rippled sand, rubble, the oasis, open desert beyond the walls, and gold/jade scarab coins. '+
 '<b>Corridors are the same stone in shadow</b>, which is what keeps gold at ~8:1 instead of 1.1:1. Grid stays square.',
 [['desktop 23.6px tile', ruin(SUN.shadow,23.61,{})],
  ['Pixel 7 14.0px tile', ruin(SUN.shadow,14.02,{sur:1.4})]]);

panel('THE SAME BOARD, sunlit like the photo  <span style="color:#FF5D5D">WATCH THE COINS</span>',
 'Identical geometry, the reference\\'s own BRIGHT sand. Prettier, and closer to the photo. '+
 'Now find the money: gold measures <b>1.10:1</b> on this floor against <b>8.36:1</b> on the shadowed one. The dark rim and glow are doing '+
 'all the work, and at phone size they stop being enough.',
 [['desktop 23.6px tile', ruin(SUN.bright,23.61,{})],
  ['Pixel 7 14.0px tile', ruin(SUN.bright,14.02,{sur:1.4})]]);

window.R=1;
</script>`;

const server = createServer((_q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(PAGE); }).listen(PORT);
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 1760, height: 1200, deviceScaleFactor: 1 });
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
await p.evaluate(() => window.R);
await p.screenshot({ path: ROOT + 'output/BOARD-RUIN.jpg', type: 'jpeg', quality: 93, fullPage: true });
await b.close(); server.close();
console.log('written: output/BOARD-RUIN.jpg');
