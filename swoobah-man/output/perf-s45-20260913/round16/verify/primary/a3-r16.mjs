/* ROUND 15 LAYER A — one tree-agnostic count harness.
 * Tree selection is ONLY VGAME. Every launch starts one strict-port server, fetches and asserts the
 * served xlplay md5, records chrome.exe before launch + the page-probed display, and closes both
 * browser and server in finally. Main arms are 50 s after a 10 s settle. */
import puppeteer from 'puppeteer-core';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const GAME = resolve(process.env.VGAME || '');
const EXPECTED_MD5 = process.env.VMD5 || '';
const PORT = Number(process.env.VPORT || 5450);
const OUT = resolve(process.env.VOUT || 'churn15-out');
const TAG = process.env.VTAG || 'x';
const PHONE = process.env.VPHONE === '1';
const CONTROL = process.env.VCONTROL || '';
const THR = Number(process.env.VTHR || 4);
const SECS = Number(process.env.VSECS || 50);
const SETTLE_MS = Number(process.env.VSETTLE_MS || 10000);
const K = Number(process.env.VK || 3);
const SEED = Number(process.env.VSEED || 20260910) >>> 0;
const allowed = ['', 'cA3'];
if (!GAME || !EXPECTED_MD5) throw new Error('VGAME and VMD5 are required');
if (!allowed.includes(CONTROL)) throw new Error('bad VCONTROL ' + CONTROL);
mkdirSync(OUT, { recursive: true });
const md5 = (b) => createHash('md5').update(b).digest('hex');
const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2' };
const chromeCount = () => {
  try { return Number(execFileSync('powershell.exe',['-NoProfile','-Command',"(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count"],{encoding:'utf8'}).trim()); }
  catch { return -1; }
};
const displayAdapters = () => {
  try { return execFileSync('powershell.exe',['-NoProfile','-Command',"Get-CimInstance Win32_VideoController | Select-Object Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status | ConvertTo-Json -Compress"],{encoding:'utf8'}).trim(); }
  catch (e) { return 'DISPLAY_QUERY_FAILED ' + e.message; }
};
let server;
let browser;
let serverClosed = false;
const closeServer = async () => {
  if (!server || serverClosed) return;
  serverClosed = true;
  await new Promise((res) => { try { server.closeAllConnections(); server.close(res); } catch { res(); } });
};
try {
  server = createServer((q,r) => {
    try {
      const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/,'') || 'index.html';
      const file = resolve(join(GAME, rel));
      if (!file.startsWith(GAME)) { r.writeHead(403).end('forbidden'); return; }
      const body = readFileSync(file);
      r.writeHead(200,{'content-type':mime[extname(file).toLowerCase()]||'application/octet-stream','cache-control':'no-store'}); r.end(body);
    } catch { r.writeHead(404).end('not found'); }
  });
  await new Promise((res,rej) => { server.once('error',rej); server.listen(PORT,'127.0.0.1',res); });
  const served = await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`,{cache:'no-store'}).then(async r=>Buffer.from(await r.arrayBuffer()));
  const servedMd5 = md5(served);
  if (servedMd5 !== EXPECTED_MD5) throw new Error(`served xlplay md5 ${servedMd5} != expected ${EXPECTED_MD5}`);
  const chromeExeBeforeLaunch = chromeCount();
  const osDisplays = displayAdapters();
  browser = await puppeteer.launch({executablePath:CHROME,headless:false,
    args:['--window-size=1616,1020','--force-color-profile=srgb','--disable-lcd-text'],
    defaultViewport:PHONE?{width:412,height:915,deviceScaleFactor:2.625,isMobile:true,hasTouch:true}:{width:1600,height:900,deviceScaleFactor:1}});
  const page=(await browser.pages())[0];
  const cdp=await page.target().createCDPSession(); if(THR>1) await cdp.send('Emulation.setCPUThrottlingRate',{rate:THR});
  const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('requestfailed',q=>errs.push('requestfailed '+q.url()));
  await page.evaluateOnNewDocument((control,k,seed) => {
    const W=window;
    let rng=seed>>>0; const origGRV=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=function(arr){
      if(!(arr instanceof Uint8Array))return origGRV(arr);
      for(let i=0;i<arr.length;i++){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;arr[i]=rng&255;}
      return arr;
    };
    W.__V={rafDepth:0,paints:0,kIn:0,kOff:0,sIn:0,sOff:0,gIn:0,gOff:0,gMpxIn:0,gMpxOff:0,pIn:0,pOff:0,hDirect:0,hDirectRim:0,forcedWidthBytes:0,lateKernel:0,latePrefetch:0,forcedLateMisses:0,drawn:{},clips:{}};
    const raf=W.requestAnimationFrame.bind(W);
    W.requestAnimationFrame=function(cb){return raf(function(ts){W.__V.rafDepth++;try{return cb(ts);}finally{W.__V.rafDepth--;}})};
    const P=CanvasRenderingContext2D.prototype, di=P.drawImage, gid=P.getImageData, tdu=HTMLCanvasElement.prototype.toDataURL;
    P.drawImage=function(){const V=W.__V,on=this.canvas&&this.canvas.id==='screen'; if(V.rafDepth>0){if(on)V.sIn++;else V.kIn++;}else{if(on)V.sOff++;else V.kOff++;}if(V.rafDepth>0&&!on){const stack=(new Error()).stack||'', calls=(stack.match(/s41DispLateCell/g)||[]).length;if(V.forceLate===1||calls===1)V.lateKernel++;else if(V.forceLate===2||calls>1)V.latePrefetch++;const c=this.canvas||{},src=arguments[0]||{},key=`d${c.width||0}x${c.height||0}/s${src.width||src.naturalWidth||0}x${src.height||src.naturalHeight||0}/n${arguments.length}`;V.drawn[key]=(V.drawn[key]||0)+1}return di.apply(this,arguments)};
    P.getImageData=function(x,y,w,h){const V=W.__V,m=w*h/1e6;if(V.rafDepth>0){V.gIn++;V.gMpxIn+=m}else{V.gOff++;V.gMpxOff+=m}return gid.apply(this,arguments)};
    HTMLCanvasElement.prototype.toDataURL=function(){const V=W.__V;if(V.rafDepth>0)V.pIn++;else V.pOff++;return tdu.apply(this,arguments)};
    const src=document.createElement('canvas'); src.width=100;src.height=100;const sg=src.getContext('2d');sg.fillStyle='#fff';sg.fillRect(0,0,100,100);
    const dst=document.createElement('canvas'); dst.width=100;dst.height=100;const dg=dst.getContext('2d',{willReadFrequently:true});
    if(control==='cA4'){
      const held=[];
      for(let i=0;i<18;i++){const c=document.createElement('canvas');c.width=1024;c.height=1024;c.getContext('2d').drawImage(src,0,0,100,100,0,0,1024,1024);held.push(c);}
      W.__forcedWidths=held; W.__V.forcedWidthBytes=18*1024*1024*4;
    }
    W.__installCountControl=function(Pub){
      const orig=Pub.draw;
      Pub.draw=function(){
        if(control==='cA3'&&!W.__V.forcedLateMisses){const S=W.SwoobahCastS41&&W.SwoobahCastS41.__sheets?W.SwoobahCastS41.__sheets():{};outer:for(const fig in S)for(const clip in S[fig])for(const skin in S[fig][clip]){const m=S[fig][clip][skin].dispLate;if(!m)continue;for(const key in m){const e=m[key];if(e&&e.bmp){if(e.bmp.close)e.bmp.close();delete m[key];W.__V.forcedLateMisses++;break outer;}}}}
        const out=orig.apply(this,arguments); W.__V.paints++;
        if(control==='cA3'&&W.__V.forcedLateMisses===1&&!W.__V.forcedLateCounted){W.__V.forceLate=1;dg.drawImage(src,0,0);W.__V.forceLate=2;dg.drawImage(src,0,0);W.__V.forceLate=0;W.__V.forcedLateCounted=true;}
        if(Pub.__s41Drawn)for(let gi=0;gi<2;gi++){const d=Pub.__s41Drawn(gi);if(!d)continue;const key=`g${gi}/${d.figure}/${d.clip}/${d.skin}/${d.rect?Math.round(d.rect[2]):0}/${d.disp&&d.disp.cellReady?'hit':'miss'}`;W.__V.clips[key]=(W.__V.clips[key]||0)+1;}
        if(control==='cA1'){
          for(let i=0;i<k;i++)dg.drawImage(src,0,0);
          setTimeout(()=>{for(let i=0;i<k;i++)dg.drawImage(src,0,0)},0);
        }
        if(control==='cA2'){for(let i=0;i<k;i++)dg.drawImage(src,0,0);W.__V.hDirect+=k;}
        if(control==='cA2rim'){for(let i=0;i<k;i++)dg.drawImage(src,0,0);W.__V.hDirectRim+=k;}
        if(control==='cA5')dst.toDataURL('image/png');
        if(control==='cA6')dg.getImageData(0,0,100,100);
        return out;
      };
    };
  },CONTROL,K,SEED);
  const query=CONTROL==='prewarmoff'?'&dispready=off':'';
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on${query}`,{waitUntil:'load'});
  const boot=await page.evaluate(()=>JSON.parse(JSON.stringify(window.__V))),bootT=Date.now();
  await page.waitForFunction('window.BOARD_XL_READY===true',{timeout:30000});
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:60000});
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready',{timeout:60000});
  const displayRefresh=await page.evaluate(()=>new Promise(res=>{const d=[];let last=0;function f(ts){if(last)d.push(ts-last);last=ts;if(d.length<90)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];res({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m),screen:{width:screen.width,height:screen.height,availWidth:screen.availWidth,availHeight:screen.availHeight,dpr:devicePixelRatio}})}}requestAnimationFrame(f)}));
  await page.evaluate(()=>window.__installCountControl(window.SwoobahXLPlay));
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  const snap=()=>page.evaluate(()=>{const v=JSON.parse(JSON.stringify(window.__V));const c=window.SwoobahXLPlay.__castS41().dispCache||{};v.__c=JSON.parse(JSON.stringify(c));
    const inv={}; const C=window.SwoobahCastS41,sh=C&&C.__sheets?C.__sheets():{};
    for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){const rec=sh[fig][clip][skin],m=rec&&rec.dispLate;if(!m)continue;for(const key in m){const e=m[key];if(!e||!e.bmp)continue;const g=`${fig}/${clip}/${skin}/${key.split('/').slice(0,2).join('/')}`;inv[g]=(inv[g]||0)+1;}}
    v.__lateInv=inv;return v});
  await new Promise(r=>setTimeout(r,SETTLE_MS));
  const a=await snap(),t0=Date.now();
  await new Promise(r=>setTimeout(r,Math.max(0,10000-(Date.now()-bootT)))); const first=await snap(),tFirst=Date.now();
  await new Promise(r=>setTimeout(r,Math.max(0,(SECS-10)*1000-(Date.now()-t0)))); const lastStart=await snap(),tLast=Date.now();
  await new Promise(r=>setTimeout(r,10000)); const b=await snap(),t1=Date.now();
  const sec=(x,y)=>Math.max(.001,(y-x)/1000), totalSec=sec(t0,t1), firstSec=sec(bootT,tFirst), lastSec=sec(tLast,t1);
  const delta=(x,y,k)=>(y[k]||0)-(x[k]||0), rate=(x,y,k,s)=>+(delta(x,y,k)/s).toFixed(4);
  const paints=Math.max(1,delta(a,b,'paints')), firstPaints=Math.max(1,delta(boot,first,'paints')), lastPaints=Math.max(1,delta(lastStart,b,'paints'));
  const cdelta=(x,y,k)=>(y.__c?.[k]??0)-(x.__c?.[k]??0);
  const forcedMb=(b.forcedWidthBytes||0)/1048576;
  const mainProjection=Number(b.__c?.totalMb||0)*3+forcedMb;
  const row={tag:TAG,treeMd5:servedMd5,phone:PHONE,control:CONTROL||null,K,seed:SEED,throttle:THR,settleMs:SETTLE_MS,secs:+totalSec.toFixed(1),chromeExeBeforeLaunch,displayRefresh,osDisplays,pageErrors:errs.length,pageErrorMessages:errs.slice(0,12),
    paintsPerSec:rate(a,b,'paints',totalSec),
    first10:{offPaintPerSec:rate(boot,first,'kOff',firstSec),offPaintPerPaint:+(delta(boot,first,'kOff')/firstPaints).toFixed(4),inPaintPerPaint:+(delta(boot,first,'kIn')/firstPaints).toFixed(4)},
    last10:{offPaintPerSec:rate(lastStart,b,'kOff',lastSec),offPaintPerPaint:+(delta(lastStart,b,'kOff')/lastPaints).toFixed(4),inPaintPerPaint:+(delta(lastStart,b,'kIn')/lastPaints).toFixed(4),
      toDataURLPerSec:+((delta(lastStart,b,'pIn')+delta(lastStart,b,'pOff'))/lastSec).toFixed(4),readbackMpxInPerSec:rate(lastStart,b,'gMpxIn',lastSec),readbackMpxOffPerSec:rate(lastStart,b,'gMpxOff',lastSec),
      lateKernelPerPaint:+(delta(lastStart,b,'lateKernel')/lastPaints).toFixed(4),lateKernelPerSec:rate(lastStart,b,'lateKernel',lastSec),latePrefetchPerPaint:+(delta(lastStart,b,'latePrefetch')/lastPaints).toFixed(4),latePrefetchPerSec:rate(lastStart,b,'latePrefetch',lastSec),
      productDirectBodyPerPaint:+(cdelta(lastStart,b,'directBodyCells')/lastPaints).toFixed(4),productDirectRimPerPaint:+(cdelta(lastStart,b,'directRimCells')/lastPaints).toFixed(4),
      harnessDirectPerPaint:+(delta(lastStart,b,'hDirect')/lastPaints).toFixed(4),harnessDirectRimPerPaint:+(delta(lastStart,b,'hDirectRim')/lastPaints).toFixed(4)},
    product:{totalMb:b.__c?.totalMb??null,sixFigureProjectionMb:+mainProjection.toFixed(3),forcedWidthMb:+forcedMb.toFixed(3),building:b.__c?.building??null,queued:b.__c?.queued??null,fillQueued:b.__c?.fillQueued??null,warmOpen:b.__c?.warmOpen??null,warmPaints:b.__c?.warmPaints??null,paintSeq:b.__c?.paintSeq??null,fillSliceMsMax:b.__c?.fillSliceMsMax??null,fillSliceBudgetMs:b.__c?.fillSliceBudgetMs??null,cellsFilled:b.__c?.cellsFilled??null,cellsTotal:b.__c?.cellsTotal??null,directBodyTotal:b.__c?.directBodyCells??null,directRimTotal:b.__c?.directRimCells??null,forcedLateMisses:b.forcedLateMisses??0,lateKernelTotal:b.lateKernel??0,latePrefetchTotal:b.latePrefetch??0},
    total:{offPaintPerSec:rate(a,b,'kOff',totalSec),inPaintPerPaint:+(delta(a,b,'kIn')/paints).toFixed(4)}};
  writeFileSync(join(OUT,`churn15-${TAG}.json`),JSON.stringify({row,boot,a,first,lastStart,b},null,1));
  console.log(JSON.stringify(row,null,1));
} finally {
  try{if(browser)await browser.close()}catch{}
  await closeServer();
}
