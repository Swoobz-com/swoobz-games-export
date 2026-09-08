/* S38 — the rope on the phone: the thief standing next to it at 412x915, and the rope's
 * DELIVERED ink measured by difference (plate+pellets alone vs plate+pellets+rope, with the
 * thief walked away and the ghosts hidden, camera pinned on the rope). */
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const VW=412,VH=915,DPR=2.625,OUT='output/mobile-s38/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:CHROME,headless:false,args:[`--window-size=${VW+16},${VH+120}`],
  defaultViewport:{width:VW,height:VH,deviceScaleFactor:DPR,isMobile:true,hasTouch:true}});
const p=(await b.pages())[0];
p.on('pageerror',e=>console.log('PAGEERROR',e.message));
await p.goto('http://127.0.0.1:5188/boardxl.html',{waitUntil:'load'});
await p.waitForFunction('window.BOARD_XL_READY === true',{timeout:30000});
await p.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:30000});
await sleep(1200);

/* the same deterministic auto-walker the other scenes use */
await p.evaluate(`(function(){
  var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay;
  var COLS=B.MOVE.cols,ROWS=B.MOVE.rows;
  var DIRS=[['left',-1,0],['right',1,0],['up',0,-1],['down',0,1]];
  function legal(c,r,d){var nc=c+d[1],nr=r+d[2];
    if(nr<0||nr>=ROWS)return null;
    if(nc<0||nc>=COLS){if(!P.TUNNEL_ROWS[nr])return null;nc=nc<0?COLS-1:0;}
    return B.isWalkable(nc,nr)?[nc,nr]:null;}
  function hasPellet(i,j){var d=B.pelletAt(i,j);return (d==='o'||d==='O')&&!P.eatenMask()[j*COLS+i];}
  function choose(c,r,cur){var opts=[],i,n;
    for(i=0;i<DIRS.length;i++) if(legal(c,r,DIRS[i])) opts.push(DIRS[i]);
    if(!opts.length) return null;
    var fwd=[];for(i=0;i<opts.length;i++){if(cur&&opts[i][1]===-cur[1]&&opts[i][2]===-cur[2])continue;fwd.push(opts[i]);}
    var pool=fwd.length?fwd:opts,hungry=[];
    for(i=0;i<pool.length;i++){n=legal(c,r,pool[i]);if(n&&hasPellet(n[0],n[1]))hungry.push(pool[i]);}
    var pick=hungry.length?hungry:pool;var h=((c*73856093)^(r*19349663))>>>0;return pick[h%pick.length];}
  var cur=null,cell=null;
  setInterval(function(){ if(!window.__autoOn) return;
    var pl=P.__play(),pc=P.playerCell(),t=pc,c2=null;
    if(pl.dir){c2=['x',pl.dir[0],pl.dir[1]];var n=legal(pc[0],pc[1],c2); if(n)t=n;}
    if(!cell||t[0]!==cell[0]||t[1]!==cell[1]||!pl.dir){cell=t;var d=choose(t[0],t[1],c2||cur);
      if(d&&!(c2&&d[1]===-c2[1]&&d[2]===-c2[2])){cur=d;P.setWant(d[0]);}}
  },40); window.__autoOn=false;
})()`);

await p.evaluate('document.getElementById("go").click()');
await sleep(300);
await p.evaluate('window.__autoOn = true');
let live=false;
for (let i=0;i<160;i++){ await sleep(500);
  live = await p.evaluate('window.SwoobahXLPlay.hud().ropeLive');
  if (live) break; }
await p.evaluate('window.__autoOn = false');
await sleep(300);
/* the thief walks up to it and stands there */
await p.evaluate(`(function(){var P=window.SwoobahXLPlay;var n=P.ropeNeighbourCell()||P.ropeCell();
  if(n) P.__placeAt(n[0],n[1]); P.repaint();})()`);
await sleep(800);
await p.screenshot({path:OUT+'pixel7-3-rope.png'});
console.log('rope live at capture:', live);

const meas = await p.evaluate(`(function(){
  var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay,M=window.SwoobahXLMobile;
  var cv=document.getElementById('screen'), g=cv.getContext('2d',{willReadFrequently:true});
  var dpr=cv.width/cv.getBoundingClientRect().width;
  var cell=P.ropeCell(); var pl=P.__play(); pl.clockMs=8000; P.__ghostsVisible(false);
  /* pin the camera ON the rope, then walk the thief off the window so the only thing that
     differs between the two renders in this crop is the rope itself */
  var xy=B.cellToScreen(cell[0],cell[1]);
  var v=B.view, plate=[(xy[0]-v.x)/v.scale,(xy[1]-v.y)/v.scale];
  M.__pinCamera(plate[0],plate[1]);
  var away=null; for(var r0=0;r0<B.MOVE.rows&&!away;r0++) for(var c0=0;c0<B.MOVE.cols;c0++)
    if(B.isWalkable(c0,r0) && Math.abs(c0-cell[0])+Math.abs(r0-cell[1])>26){away=[c0,r0];break;}
  P.__placeAt(away[0],away[1]);
  function board(){ B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()}); }
  board(); var A=g.getImageData(0,0,cv.width,cv.height).data;
  board(); P.draw(g); var Bd=g.getImageData(0,0,cv.width,cv.height).data;
  var rp=B.cellToScreen(cell[0],cell[1]); var s=P.__cellPx(cell[0],cell[1]);
  var HW=Math.round(1.2*s), HH=Math.round(2.2*s);
  var x0=1e9,y0=1e9,x1=-1,y1=-1,n=0,W=cv.width;
  for(var y=Math.max(0,Math.round(rp[1]-HH));y<Math.min(cv.height,Math.round(rp[1]+HH));y++)
   for(var x=Math.max(0,Math.round(rp[0]-HW));x<Math.min(W,Math.round(rp[0]+HW));x++){
    var i=(y*W+x)*4;
    if(A[i]!==Bd[i]||A[i+1]!==Bd[i+1]||A[i+2]!==Bd[i+2]){n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
  M.__pinCamera(null); P.__ghostsVisible(true);
  return { ropeCell:cell, live:P.hud().ropeLive, dpr:dpr, cellCSS:s/dpr, changedPx:n,
           inkDevice:[x1-x0+1,y1-y0+1], inkCSS:[(x1-x0+1)/dpr,(y1-y0+1)/dpr],
           windowCells:[2.4,4.4] };
})()`);
console.log('ROPE', JSON.stringify(meas));
writeFileSync(OUT+'report-rope-pixel7.json', JSON.stringify({live, meas}, null, 2));
await b.close();
