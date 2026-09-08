/* S38 MOBILE FRAME — the four scenes, on a real phone viewport.
 *
 *   node output/mobile-s38/_scenes.mjs 412 915 2.625 pixel7
 *   node output/mobile-s38/_scenes.mjs 390 844 3     iphone14pro
 *
 * Photographs lobby / walking / near the rope / the bust banner, measures the delivered thief
 * (by DIFFERENCE: the same frame with him somewhere else, so the number is his real drawn ink
 * and not an arithmetic claim about a bounding box), the board window fraction, and the frame
 * cost while the camera is sliding. Asserts nothing.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/mobile-s38/';
const VW = Number(process.argv[2] || 412), VH = Number(process.argv[3] || 915);
const DPR = Number(process.argv[4] || 2.625), TAG = process.argv[5] || 'phone';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb'],
  defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: true, hasTouch: true },
});
const page = (await browser.pages())[0];
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('CONSOLE', m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 30000 });
await sleep(1200);

/* the deterministic auto-walker, the same shape _qa-xl-play and _cam-cohesion use */
await page.evaluate(`(function () {
  var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  var COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
  var DIRS = [['left',-1,0],['right',1,0],['up',0,-1],['down',0,1]];
  function legal(c,r,d){var nc=c+d[1],nr=r+d[2];
    if(nr<0||nr>=ROWS)return null;
    if(nc<0||nc>=COLS){if(!P.TUNNEL_ROWS[nr])return null;nc=nc<0?COLS-1:0;}
    return B.isWalkable(nc,nr)?[nc,nr]:null;}
  function hasPellet(i,j){var d=B.pelletAt(i,j);return (d==='o'||d==='O')&&!P.eatenMask()[j*COLS+i];}
  function choose(c,r,cur){var opts=[],i,n;
    for(i=0;i<DIRS.length;i++) if(legal(c,r,DIRS[i])) opts.push(DIRS[i]);
    if(!opts.length) return null;
    var fwd=[]; for(i=0;i<opts.length;i++){ if(cur&&opts[i][1]===-cur[1]&&opts[i][2]===-cur[2]) continue; fwd.push(opts[i]); }
    var pool=fwd.length?fwd:opts, hungry=[];
    for(i=0;i<pool.length;i++){n=legal(c,r,pool[i]); if(n&&hasPellet(n[0],n[1])) hungry.push(pool[i]);}
    var pick=hungry.length?hungry:pool;
    var h=((c*73856093)^(r*19349663))>>>0; return pick[h%pick.length];}
  var cur=null, cell=null;
  window.__walkTick = function(){
    var pl=P.__play(), pc=P.playerCell(), target=pc, c2=null;
    if(pl.dir){c2=['x',pl.dir[0],pl.dir[1]];var n=legal(pc[0],pc[1],c2); if(n) target=n;}
    if(!cell||target[0]!==cell[0]||target[1]!==cell[1]||!pl.dir){
      cell=target; var d=choose(target[0],target[1],c2||cur);
      if(d&&!(c2&&d[1]===-c2[1]&&d[2]===-c2[2])){cur=d;P.setWant(d[0]);}}
  };
  window.__autoOn = false;
  setInterval(function(){ if(window.__autoOn) window.__walkTick(); }, 40);
})()`);

const shot = async (name) => { await page.screenshot({ path: `${OUT}${TAG}-${name}.png` }); console.log('shot', name); };
const state = () => page.evaluate(`(function(){
  var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay,M=window.SwoobahXLMobile;
  var cv=document.getElementById('screen'), r=cv.getBoundingClientRect();
  var dpr=cv.width/r.width, pc=P.playerCell();
  var lg=document.getElementById('grp-legend'), lr=lg.getBoundingClientRect();
  var ms=document.getElementById('grp-money');
  var kk=getComputedStyle(ms.querySelector('.k')).fontSize, vv=getComputedStyle(ms.querySelector('.v')).fontSize;
  var bn=document.getElementById('banner'), br=bn.getBoundingClientRect();
  return { cell:pc, cellCSS:P.__cellPx(pc[0],pc[1])/dpr, boardFrac:r.height/innerHeight,
           legend:{ h:Math.round(lr.height), scrollW:lg.scrollWidth, clientW:lg.clientWidth,
                    wraps: lg.scrollWidth > lg.clientWidth || Math.round(lr.height) > 30,
                    text: lg.textContent.replace(/\s+/g,' ').trim() },
           labelPx:{ k:kk, v:vv },
           bannerBox:[Math.round(br.width),Math.round(br.height),Math.round(br.left)],
           canvasCSS:[r.width,r.height], mobile:M.__state(), banner:P.banner(),
           rope:{dropped:P.ropeDropped(),cell:P.ropeCell(),live:P.hud().ropeLive},
           phase:P.roundState().phase.kind };
})()`);

/* ── 1 · LOBBY ─────────────────────────────────────────────────────────────── */
await shot('1-lobby');
console.log('lobby', JSON.stringify(await state()));

/* the delivered thief, BY DIFFERENCE: draw the frame, move him far away with the camera pinned,
 * draw again, and take the bounding box of what changed. That is his real ink at this size. */
const thief = await page.evaluate(`(function(){
  var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay,M=window.SwoobahXLMobile;
  var cv=document.getElementById('screen'), g=cv.getContext('2d',{willReadFrequently:true});
  var dpr=cv.width/cv.getBoundingClientRect().width;
  var pl=P.__play(); pl.clockMs=8000; P.__ghostsVisible(false);
  var st=M.__state(), fx=st.camPlate[0], fy=st.camPlate[1];
  var home=P.playerCell();
  function paint(){ B.camera({fx:fx,fy:fy}); B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()}); P.draw(g); return g.getImageData(0,0,cv.width,cv.height).data; }
  var a=paint();
  /* a walkable square far outside the window */
  var away=null;
  for(var r0=0;r0<B.MOVE.rows&&!away;r0++) for(var c0=0;c0<8;c0++) if(B.isWalkable(c0,r0)){away=[c0,r0];break;}
  P.__placeAt(away[0],away[1]);
  var b=paint();
  P.__placeAt(home[0],home[1]); P.__ghostsVisible(true);
  var W=cv.width,H=cv.height,x0=1e9,y0=1e9,x1=-1,y1=-1,n=0;
  for(var y=0;y<H;y++)for(var x=0;x<W;x++){var i=(y*W+x)*4;
    if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3]){
      if(x<W*0.75){n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}}
  return { home:home, away:away, dpr:dpr, changedPx:n,
           inkBoxDevice:[x1-x0+1,y1-y0+1], inkBoxCSS:[(x1-x0+1)/dpr,(y1-y0+1)/dpr],
           cellCSS:P.__cellPx(home[0],home[1])/dpr };
})()`);
console.log('THIEF', JSON.stringify(thief));

/* ── 2 · WALKING MID-BOARD ─────────────────────────────────────────────────── */
await page.evaluate('document.getElementById("go").click()');
await sleep(300);
await page.evaluate('window.__autoOn = true');
await sleep(5000);
await shot('2-walking');
const s2 = await state(); console.log('walking', JSON.stringify(s2));

/* ── frame cost while the camera is sliding ────────────────────────────────── */
const fps = await page.evaluate(`(function(){ return new Promise(function(res){
  var t=[], last=performance.now(), n=0;
  function step(){ var now=performance.now(); t.push(now-last); last=now; if(++n<120) requestAnimationFrame(step);
    else { t.sort(function(a,b){return a-b;}); res({ n:t.length, avgMs:Math.round(t.reduce(function(a,b){return a+b;},0)/t.length*100)/100, p95Ms:Math.round(t[Math.floor(t.length*0.95)]*100)/100 }); } }
  requestAnimationFrame(step); }); })()`);
console.log('FPS', JSON.stringify(fps));

/* ── 3 · NEAR THE ROPE ─────────────────────────────────────────────────────── */
let guard = 0;
while (guard++ < 60 && !(await page.evaluate('window.SwoobahXLPlay.ropeDropped()'))) await sleep(500);
await sleep(400);
/* park him next to the rope with the camera on it */
await page.evaluate(`(function(){ var P=window.SwoobahXLPlay; var n=P.ropeNeighbourCell()||P.ropeCell();
  window.__autoOn=false; if(n) P.__placeAt(n[0],n[1]); P.repaint(); })()`);
await sleep(700);
await shot('3-rope');
console.log('rope', JSON.stringify(await state()));

/* ── 4 · THE BANNER ────────────────────────────────────────────────────────── */
/* the walker stays PARKED: a real Buster that closes on a moving thief resolves as a miss,
 * and the shot wanted here is the one where he does not get away. */
await page.evaluate('window.__autoOn = false');
await sleep(400);
await page.evaluate('window.SwoobahXLPlay.__forceBuster(false, 137, "B")');
let bann = '';
for (let i = 0; i < 50; i++) {
  await sleep(400);
  bann = await page.evaluate('window.SwoobahXLPlay.banner()');
  if (/GOT YOU|BUST/.test(bann)) break;
}
await sleep(500);
await shot('4-banner');
console.log('banner text', JSON.stringify(bann));
const s4 = await state(); console.log('banner', JSON.stringify(s4));

/* ── the help sheet, and a tap-target census ───────────────────────────────── */
await page.evaluate('document.getElementById("helpbtn").click()');
await sleep(300);
await shot('5-help');
await page.evaluate('document.getElementById("helpclose").click()');

const targets = await page.evaluate(`(function(){
  var ids=['bet-down','bet-up','go','helpbtn'], out=[];
  ids.forEach(function(id){var e=document.getElementById(id),r=e.getBoundingClientRect();
    out.push({id:id,w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top)});});
  [].forEach.call(document.querySelectorAll('#pad .k'),function(e){var r=e.getBoundingClientRect();
    out.push({id:'pad-'+e.getAttribute('data-dir'),w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top)});});
  return out; })()`);
console.log('TARGETS', JSON.stringify(targets));

writeFileSync(`${OUT}report-${TAG}.json`, JSON.stringify(
  { viewport: [VW, VH, DPR], thief, fps, targets, walking: s2, banner: s4 }, null, 2));
await browser.close();
