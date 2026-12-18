/* ROUND 20 COPY (BRIEF-R20 criterion v7 + USER-RULINGS-R20) of the round-19 harness. Changes, each named:
 *  - ITEM 8 MINOR 6: the Chrome flags are read back from the LAUNCHED browser (CDP
 *    Browser.getBrowserCommandLine); every row carries row.launchedCmdline + row.launchedFlagsOk and the
 *    analyzer marks a row without them INVALID. (Puppeteer merges --disable-features into one switch.)
 *  - A4 only (R20-1 / E1 = YES): a snapshot at SECS-30 gives the U3 last-30-s window (lateEvicted growth
 *    and observed-bytes growth); row.a4r20 prints MEASURED two-figure MiB and PROJECTED six-figure MiB
 *    (MEASURED x 3, never measured) with the strip count HEAD's saturation term reads. The existing served
 *    kind `budgetup` (12 -> 30 MiB/figure) is the cA4 must-fail, read on this SAME instrument.
 *  - A7 only (R20-2 / ESC-4): VCONTROL 'nodeadlineforcewant' serves nodeadline AND forcewant in ONE arm
 *    and runs the width sweep across the whole 500-slice sample (long queue); 'nodeadline' alone stays.
 *  - LOADED law: measured by the driver (la-run-r20.mjs) around each launch, not in this file.
 * Nothing else changed; no assertion removed. */
/* ROUND 19 COPY (BRIEF-R19 criterion v6) of the round-18 continuation harness. Changes, each named by its ruling:
 *  - U2: VCONTROL 'a3force' (A3) and 'cA4' (A4) serve the EXISTING product mutation forcewant (removes the
 *    S41_DISP_MAX_RATIO cap in s41DispWants) PLUS the width sweep, in the SAME arm the gate reads.
 *  - U3: every row carries r19.observedLast10GrowthPct and paints/s for the A4 saturation precondition.
 *  - ITEM 5: every row carries r19.walkItersInPaint, recordBytesCached, the harness-walked allocated record
 *    bytes and the arm's late misses (directCells + directRimCells delta), so the in-paint walk line and the
 *    cached == walked equality are read on EVERY arm.
 *  - A7 (U4): VCONTROL 'nodeadline' serves the product with the slice deadline removed (s41DispFillSlice
 *    drains the whole queue in one call); the r13-backup arm is retired.
 * Nothing else changed; no assertion removed. */
/* ROUND 18 LAYER A v5 (CONTINUATION, generated from build/cont/la-template.mjs) — criterion-specific tree-agnostic count harness.
 * Chrome runs with native-window-occlusion and background throttling DISABLED (a covered headed window
 * stopped rAF and hung an evaluate for 180 s on this box, 2026-09-22T22:56Z). Continuation additions: declared product symbols with in-page typeof + grep count on the served tree
 * (HEAD-execution law), phone resident-cell census (vacuity law, N = 20), served-mutant md5 asserted,
 * max rAF gap, first-10 fill rate, cA3 width sweep inside the measured last-10 window.
 * Tree selection is ONLY VGAME. Every launch starts one strict-port server, fetches and asserts the
 * served xlplay md5, records chrome.exe before launch + the page-probed display, and closes both
 * browser and server in finally. Main arms are 50 s after a 10 s settle. */
import puppeteer from 'puppeteer-core';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const CRITERION = 'A4';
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
const allowed = ['', 'nocache', 'cA1', 'cA2', 'cA2rim', 'cA3', 'cA4', 'budgetup', 'cA5', 'cA6'];
if (!GAME || !EXPECTED_MD5) throw new Error('VGAME and VMD5 are required');
const ALLOWED = ["","cA4","budgetup"];
if (!ALLOWED.includes(CONTROL)) throw new Error(`bad ${CRITERION} VCONTROL ${CONTROL}`);
const DECLARED = [{"clause":"A4 record half (sheet walk)","leaf":"__sheets","path":"window.SwoobahCastS41.__sheets"},{"clause":"A4 late half (settled late bitmaps)","leaf":"dispLate","path":""}]; /* {clause, leaf (grep on served tree), path (in-page typeof; may be empty)} */
const VACUITY_N = 20;
mkdirSync(OUT, { recursive: true });
const md5 = (b) => createHash('md5').update(b).digest('hex');

function mutateProduct(body) {
  let src=body.toString('utf8');
  const rep=(a,b,n=1)=>{let k=0;while(k<n){if(!src.includes(a))throw new Error(`control ${CONTROL}: product anchor absent`);src=src.replace(a,b);k++;}};
  if(CONTROL==='cA1'){
    rep('  function draw(ctx) {',`  var s45A1ControlCanvas=root.document.createElement('canvas'); s45A1ControlCanvas.width=1; s45A1ControlCanvas.height=1; var s45A1ControlG=s45A1ControlCanvas.getContext('2d');
  function draw(ctx) {
    root.setTimeout(function(){ for(var s45q=0;s45q<${K};s45q++)s45A1ControlG.drawImage(ctx.canvas,0,0,1,1,0,0,1,1); },0);`);
  }
  if(CONTROL==='cA5')rep('  function draw(ctx) {',`  function draw(ctx) {
    root.setTimeout(function(){ctx.canvas.toDataURL('image/png');},0);`);
  if(CONTROL==='cA6')rep('  function draw(ctx) {',`  function draw(ctx) {
    ctx.getImageData(0,0,Math.min(100,ctx.canvas.width),Math.min(100,ctx.canvas.height));`);
  if(CONTROL==='nocache'){
    rep('    var cap = s41DispKeyCap(rec);','    var cap = 0;');
    rep("    if (!rec || s41DispOff || typeof root.createImageBitmap !== 'function') return null;","    if (true || !rec || s41DispOff || typeof root.createImageBitmap !== 'function') return null;");
    rep("    if (!rec || s41DispOff || typeof root.createImageBitmap !== 'function') return;","    if (true || !rec || s41DispOff || typeof root.createImageBitmap !== 'function') return;");
  }
  if(CONTROL==='cA2')rep('        s41DispShotDeadline = 0; s41DispShotAttempted = false;',`        s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispDirectCells += ${K};`);
  if(CONTROL==='cA2rim')rep('        s41DispShotDeadline = 0; s41DispShotAttempted = false;',`        s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispDirectRimCells += ${K};`);
  if(CONTROL==='a3force'||CONTROL==='cA4')rep('    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;','    return rec.scale > 1;');
  if(CONTROL==='budgetup')rep('var S41_DISP_LATE_BYTES_PER_FIGURE = 12 * 1024 * 1024;','var S41_DISP_LATE_BYTES_PER_FIGURE = 30 * 1024 * 1024;');
  return Buffer.from(src);
}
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
      let body = readFileSync(file);
      if (rel.replace(/\\/g,'/') === 'js/xlplay.js' && CONTROL) body=mutateProduct(body);
      r.writeHead(200,{'content-type':mime[extname(file).toLowerCase()]||'application/octet-stream','cache-control':'no-store'}); r.end(body);
    } catch { r.writeHead(404).end('not found'); }
  });
  await new Promise((res,rej) => { server.once('error',rej); server.listen(PORT,'127.0.0.1',res); });
  const served = await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`,{cache:'no-store'}).then(async r=>Buffer.from(await r.arrayBuffer()));
  const servedMd5 = md5(served);
  const localMd5 = md5(readFileSync(join(GAME,'js','xlplay.js')));
  if (localMd5 !== EXPECTED_MD5) throw new Error(`local xlplay md5 ${localMd5} != expected ${EXPECTED_MD5}`);
  const sourceControl=['nocache','cA1','cA2','cA2rim','budgetup','cA5','cA6','a3force','cA4'].includes(CONTROL)||(CONTROL==='split'||CONTROL==='splitnocache');
  const localSrc = readFileSync(join(GAME,'js','xlplay.js'));
  const expectedServed = sourceControl ? md5(mutateProduct(localSrc)) : EXPECTED_MD5;
  if (servedMd5 !== expectedServed) throw new Error(`served md5 ${servedMd5} != expected served ${expectedServed}`);
  const grepText = localSrc.toString('utf8');
  const grepCount = (leaf) => leaf ? grepText.split(leaf).length - 1 : null;
  if (!sourceControl && servedMd5 !== EXPECTED_MD5) throw new Error(`served xlplay md5 ${servedMd5} != expected ${EXPECTED_MD5}`);
  if (sourceControl && servedMd5 === EXPECTED_MD5) throw new Error(`control ${CONTROL}: served source was not mutated`);
  const chromeExeBeforeLaunch = chromeCount();
  const osDisplays = displayAdapters();
  browser = await puppeteer.launch({executablePath:CHROME,headless:false,protocolTimeout:600000,
    args:['--window-size=1616,1020','--force-color-profile=srgb','--disable-lcd-text','--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'],
    defaultViewport:PHONE?{width:412,height:915,deviceScaleFactor:2.625,isMobile:true,hasTouch:true}:{width:1600,height:900,deviceScaleFactor:1}});
  const page=(await browser.pages())[0];
  /* ROUND 20 MINOR 6: flags read back from the LAUNCHED browser */
  const launchedCmd=await (async()=>{let le=null;for(const make of [()=>browser.target().createCDPSession(),()=>page.createCDPSession()]){try{const s=await make();const r=await s.send('Browser.getBrowserCommandLine');await s.detach().catch(()=>{});return {cmd:r.arguments,error:null};}catch(e){le=String(e&&e.message||e).split('\n')[0];}}return {cmd:null,error:le};})();
  const launchedFlagsOk=(()=>{const cmd=launchedCmd.cmd;if(!Array.isArray(cmd))return false;const df=cmd.filter(a=>typeof a==='string'&&a.startsWith('--disable-features='));const last=df.length?df[df.length-1].slice('--disable-features='.length).split(','):[];return last.includes('CalculateNativeWinOcclusion')&&['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'].every(f=>cmd.includes(f));})();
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
    W.__V={rafDepth:0,paints:0,kIn:0,kOff:0,sIn:0,sOff:0,gIn:0,gOff:0,gMpxIn:0,gMpxOff:0,pIn:0,pOff:0,hDirect:0,hDirectRim:0,forcedWidthBytes:0,lateFillIn:0,lateFillOff:0,lateReserveIn:0,lateAnyIn:0,forcedLateMisses:0,cells:{},cellWin:0,allKeys:{},allBytes:0,allN:0,winWarm:0,winCold:0,winColdBytes:0,lastOffPaintMs:null,lastOffPaintPaint:null,drawn:{},clips:{}};
    W.__padIdx=new WeakMap(); W.__padN=0; W.__imgIdx=new WeakMap(); W.__imgN=0;
    W.__idOf=function(o){if(!o||typeof o!=='object')return 'x';let i=W.__imgIdx.get(o);if(i===undefined){i=W.__imgN++;W.__imgIdx.set(o,i);}return 'i'+i;};
    const raf=W.requestAnimationFrame.bind(W);
    W.__gap={last:0,max:0,on:0};
    W.requestAnimationFrame=function(cb){return raf(function(ts){const G=W.__gap;if(G.on){if(G.last&&ts-G.last>G.max)G.max=ts-G.last;G.last=ts;}W.__V.rafDepth++;try{return cb(ts);}finally{W.__V.rafDepth--;}})};
    const P=CanvasRenderingContext2D.prototype, di=P.drawImage, gid=P.getImageData, tdu=HTMLCanvasElement.prototype.toDataURL;
    P.drawImage=function(){const V=W.__V,on=this.canvas&&this.canvas.id==='screen'; if(V.rafDepth>0){if(on)V.sIn++;else V.kIn++;}else{if(on)V.sOff++;else{V.kOff++;V.lastOffPaintMs=performance.now();V.lastOffPaintPaint=V.paints;}} if(!on){const st=(new Error()).stack||'';  const isFill=st.indexOf('s41DispLateFillOne')>=0, isRes=st.indexOf('s41DispLateReserve')>=0,        isAnyLate=isFill||isRes||st.indexOf('s41DispLateCell')>=0||st.indexOf('s41DispWantLateCell')>=0;  if(isFill){if(V.rafDepth>0)V.lateFillIn++;else V.lateFillOff++;}  if(isRes&&V.rafDepth>0)V.lateReserveIn++;  if(isAnyLate&&V.rafDepth>0)V.lateAnyIn++;  if(V.cellWin&&arguments.length===9){const c=this.canvas;let pi=W.__padIdx.get(c);if(pi===undefined){pi=W.__padN++;W.__padIdx.set(c,pi);}   const sid=W.__idOf(arguments[0]);   const k=pi+'|'+sid+'|sx'+arguments[1]+'|'+arguments[7]+'x'+arguments[8];   const e=V.cells[k]||(V.cells[k]={n:0,bytes:(arguments[7]||0)*(arguments[8]||0)*4,first:V.paints});e.n++;   if(V.allKeys[k]!==undefined){V.winWarm++;}else{V.winCold++;V.winColdBytes+=(arguments[7]||0)*(arguments[8]||0)*4;}}  if(arguments.length===9){const c2=this.canvas;let pj=W.__padIdx.get(c2);if(pj===undefined){pj=W.__padN++;W.__padIdx.set(c2,pj);}   const sid2=W.__idOf(arguments[0]);   const k2=pj+'|'+sid2+'|sx'+arguments[1]+'|'+arguments[7]+'x'+arguments[8];   if(V.allKeys[k2]===undefined){V.allKeys[k2]=(arguments[7]||0)*(arguments[8]||0)*4;V.allBytes+=V.allKeys[k2];V.allN++;}}}if(V.rafDepth>0&&!on){const c=this.canvas||{},src=arguments[0]||{},key=`d${c.width||0}x${c.height||0}/s${src.width||src.naturalWidth||0}x${src.height||src.naturalHeight||0}/n${arguments.length}`;V.drawn[key]=(V.drawn[key]||0)+1}return di.apply(this,arguments)};
    P.getImageData=function(x,y,w,h){const V=W.__V,m=w*h/1e6;if(V.rafDepth>0){V.gIn++;V.gMpxIn+=m}else{V.gOff++;V.gMpxOff+=m}return gid.apply(this,arguments)};
    HTMLCanvasElement.prototype.toDataURL=function(){const V=W.__V;if(V.rafDepth>0)V.pIn++;else V.pOff++;return tdu.apply(this,arguments)};
    const src=document.createElement('canvas'); src.width=100;src.height=100;const sg=src.getContext('2d');sg.fillStyle='#fff';sg.fillRect(0,0,100,100);
    const dst=document.createElement('canvas'); dst.width=100;dst.height=100;const dg=dst.getContext('2d',{willReadFrequently:true});
    W.__installCountControl=function(Pub){
      const orig=Pub.draw;
      Pub.draw=function(){
        const out=orig.apply(this,arguments); W.__V.paints++;
        if(Pub.__s41Drawn)for(let gi=0;gi<2;gi++){const d=Pub.__s41Drawn(gi);if(!d)continue;const key=`g${gi}/${d.figure}/${d.clip}/${d.skin}/${d.rect?Math.round(d.rect[2]):0}/${d.disp&&d.disp.cellReady?'hit':'miss'}`;W.__V.clips[key]=(W.__V.clips[key]||0)+1;}
        if(false&&control==='cA1'){
          for(let i=0;i<k;i++)dg.drawImage(src,0,0);
          setTimeout(()=>{for(let i=0;i<k;i++)dg.drawImage(src,0,0)},0);
        }
        if(false&&control==='cA5')dst.toDataURL('image/png');
        if(false&&control==='cA6')dg.getImageData(0,0,100,100);
        return out;
      };
    };
  },CONTROL,K,SEED);
  const query='';
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on${query}`,{waitUntil:'load',timeout:180000});
  const boot=await page.evaluate(()=>JSON.parse(JSON.stringify(window.__V))),bootT=Date.now();
  await page.waitForFunction('window.BOARD_XL_READY===true',{timeout:180000});
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:240000});
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready',{timeout:240000});
  const displayRefresh=await page.evaluate(()=>new Promise(res=>{const d=[];let last=0;function f(ts){if(last)d.push(ts-last);last=ts;if(d.length<90)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];res({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m),screen:{width:screen.width,height:screen.height,availWidth:screen.availWidth,availHeight:screen.availHeight,dpr:devicePixelRatio}})}}requestAnimationFrame(f)}));
  const symbolRows = await page.evaluate((decls)=>decls.map(d=>{let type='n/a';if(d.path){try{type=typeof Function('return '+d.path)();}catch(e){type='undefined';}}return {...d,type};}),DECLARED);
  for (const r of symbolRows){ r.grep = grepCount(r.leaf); r.present = r.path ? r.type!=='undefined' : r.grep>0; r.status = r.present ? 'present' : 'N-A asserted absence (typeof '+r.type+', grep '+r.grep+')'; }
  await page.evaluate(()=>window.__installCountControl(window.SwoobahXLPlay));
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  const snap=()=>page.evaluate(()=>{const v=JSON.parse(JSON.stringify(window.__V));const c=window.SwoobahXLPlay.__castS41().dispCache||{};v.__c=JSON.parse(JSON.stringify(c));
    const inv={}; const C=window.SwoobahCastS41,sh=C&&C.__sheets?C.__sheets():{};let recordBytes=0,lateBytes=0,recordAllocations=0,lateAllocations=0;
    for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){const rec=sh[fig][clip][skin],list=rec&&rec.disp;
      for(const d of list||[]){if(!d||d.evicted)continue;if(d.img){recordBytes+=d.cellW*rec.frames*d.cellH*4;recordAllocations++;}if(d.rim){recordBytes+=d.rimW*rec.frames*d.rimH*4;recordAllocations++;}}
      const m=rec&&rec.dispLate;if(!m)continue;for(const key in m){const e=m[key];if(!e||!e.bmp)continue;const g=`${fig}/${clip}/${skin}/${key.split('/').slice(0,2).join('/')}`;inv[g]=(inv[g]||0)+1;lateBytes+=(e.bytes||((e.cellW||0)*(e.cellH||0)*4));lateAllocations++;}}
    v.__lateInv=inv;v.__observedInstrument={recordBytes,lateBytes,totalBytes:recordBytes+lateBytes,recordAllocations,lateAllocations};v.nowMs=performance.now();return v});
  const cellWin=(o)=>page.evaluate((x)=>{if(x){window.__V.cells={};window.__V.winWarm=0;window.__V.winCold=0;window.__V.winColdBytes=0;window.__V.cellWin=1;}else window.__V.cellWin=0;},o);
  await new Promise(r=>setTimeout(r,SETTLE_MS));
  const a=await snap(),t0=Date.now();
  if(CONTROL==='cA4'){
    const widths=[1120,1280,1440,1760,1920,2080];
    for(const width of widths){await page.setViewport({width,height:900,deviceScaleFactor:1});await new Promise(r=>setTimeout(r,2500));}
    await page.setViewport({width:1600,height:900,deviceScaleFactor:1});
  }
  await new Promise(r=>setTimeout(r,Math.max(0,10000-(Date.now()-bootT)))); const first=await snap(),tFirst=Date.now();
  /* ROUND 20 U3: the last-30-s window opens at SECS-30 */
  let last30=null,tLast30=null; if(SECS>=40){await new Promise(r=>setTimeout(r,Math.max(0,(SECS-30)*1000-(Date.now()-t0)))); last30=await snap(); tLast30=Date.now();}
  await new Promise(r=>setTimeout(r,Math.max(0,(SECS-10)*1000-(Date.now()-t0)))); const lastStart=await snap(),tLast=Date.now(); await cellWin(true); await page.evaluate(()=>{window.__gap.on=1;window.__gap.last=0;window.__gap.max=0;});
  if(CONTROL==='cA3'||CONTROL==='a3force'){ const widths=[2400,1000,2800,1200,3200,1400,3600,900,2600,1100,3000,1300,3400,1500,3800,1700,2200,1900,4000,1600]; for(const width of widths){await page.setViewport({width,height:900,deviceScaleFactor:1});await new Promise(r=>setTimeout(r,500));} await page.setViewport({width:1600,height:900,deviceScaleFactor:1}); }
  else await new Promise(r=>setTimeout(r,10000));
  const b=await snap(),t1=Date.now(); await cellWin(false); const maxRafGapMs=await page.evaluate(()=>+window.__gap.max.toFixed(1));
  const sec=(x,y)=>Math.max(.001,(y-x)/1000), totalSec=sec(t0,t1), firstSec=sec(bootT,tFirst), lastSec=sec(tLast,t1);
  const delta=(x,y,k)=>(y[k]||0)-(x[k]||0), rate=(x,y,k,s)=>+(delta(x,y,k)/s).toFixed(4);
  const paints=Math.max(1,delta(a,b,'paints')), firstPaints=Math.max(1,delta(boot,first,'paints')), lastPaints=Math.max(1,delta(lastStart,b,'paints'));
  const cdelta=(x,y,k)=>(y.__c?.[k]??0)-(x.__c?.[k]??0);
  const forcedMb=(b.forcedWidthBytes||0)/1048576;
  const observedTwoMb=Number((b.__observedInstrument?.totalBytes||0)/1048576); /* A4: SUM OF REAL RETAINED ALLOCATIONS walked live by the harness, never the product constant */
  const mainProjection=observedTwoMb*3+forcedMb;
  const row={criterion:CRITERION,tag:TAG,treeMd5:localMd5,servedMd5,phone:PHONE,control:CONTROL||null,K,seed:SEED,throttle:THR,settleMs:SETTLE_MS,secs:+totalSec.toFixed(1),chromeExeBeforeLaunch,displayRefresh,osDisplays,pageErrors:errs.length,pageErrorMessages:errs.slice(0,12),
    paintsPerSec:rate(a,b,'paints',totalSec),
    symbols:symbolRows, absent:symbolRows.filter(r=>!r.present).map(r=>r.clause), maxRafGapMsLast10:maxRafGapMs,
    phoneCensus:PHONE?{residentTotal:b.__c?.residentCells?.total??null,residentBody:b.__c?.residentCells?.body??null,residentRim:b.__c?.residentCells?.rim??null,vacuityN:VACUITY_N,vacuous:!((b.__c?.residentCells?.total??0)>=VACUITY_N)}:null,
    first10:{lateFillPerSec:rate(boot,first,'lateFillOff',firstSec),offPaintPerSec:rate(boot,first,'kOff',firstSec),offPaintPerPaint:+(delta(boot,first,'kOff')/firstPaints).toFixed(4),inPaintPerPaint:+(delta(boot,first,'kIn')/firstPaints).toFixed(4)},
    last10:{offPaintPerSec:rate(lastStart,b,'kOff',lastSec),lateFillPerSec:rate(lastStart,b,'lateFillOff',lastSec),nonFillOffPaintPerSec:+((delta(lastStart,b,'kOff')-delta(lastStart,b,'lateFillOff'))/lastSec).toFixed(4),firstDemandPerSec:+((b.winCold||0)/lastSec).toFixed(4),offPaintPerPaint:+(delta(lastStart,b,'kOff')/lastPaints).toFixed(4),inPaintPerPaint:+(delta(lastStart,b,'kIn')/lastPaints).toFixed(4),
      toDataURLPerSec:+((delta(lastStart,b,'pIn')+delta(lastStart,b,'pOff'))/lastSec).toFixed(4),readbackMpxInPerSec:rate(lastStart,b,'gMpxIn',lastSec),readbackMpxOffPerSec:rate(lastStart,b,'gMpxOff',lastSec),
      productDirectBodyPerPaint:+(cdelta(lastStart,b,'directBodyCells')/lastPaints).toFixed(4),productDirectRimPerPaint:+(cdelta(lastStart,b,'directRimCells')/lastPaints).toFixed(4),
      harnessDirectPerPaint:+(delta(lastStart,b,'hDirect')/lastPaints).toFixed(4),harnessDirectRimPerPaint:+(delta(lastStart,b,'hDirectRim')/lastPaints).toFixed(4)},
    product:{instrument:b.__observedInstrument,productCensusObservedMb:b.__c?.observedMb??null,totalMb:b.__c?.totalMb??null,observedMb:+observedTwoMb.toFixed(3),observedBytes:b.__observedInstrument?.totalBytes??0,residentCells:b.__c?.residentCells??null,sixFigureProjectionMb:+mainProjection.toFixed(3),forcedWidthMb:+forcedMb.toFixed(3),building:b.__c?.building??null,queued:b.__c?.queued??null,fillQueued:b.__c?.fillQueued??null,warmOpen:b.__c?.warmOpen??null,warmPaints:b.__c?.warmPaints??null,paintSeq:b.__c?.paintSeq??null,fillSliceMsMax:b.__c?.fillSliceMsMax??null,fillSliceBudgetMs:b.__c?.fillSliceBudgetMs??null,cellsFilled:b.__c?.cellsFilled??null,cellsTotal:b.__c?.cellsTotal??null,directBodyTotal:b.__c?.directBodyCells??null,directRimTotal:b.__c?.directRimCells??null,lateFull:b.__c?.lateFull??null,latePending:b.__c?.latePending??null,lateQueued:b.__c?.lateQueued??null,lateReady:b.__c?.lateReady??null,lateBytesMb:b.__c?.lateMb??null,lateMaxMb:b.__c?.lateMaxBytes==null?null:+(b.__c.lateMaxBytes/1048576).toFixed(3),lateHits:b.__c?.lateHits??null,lateEvicted:b.__c?.lateEvicted??null,lateEvictedDelta:cdelta(a,b,'lateEvicted'),lateEvictedLast10:cdelta(lastStart,b,'lateEvicted'),lateHitsLast10:cdelta(lastStart,b,'lateHits'),lateFillsOffPaint:b.__c?.lateFillsOffPaint??null,fillsInPaint:b.__c?.fillsInPaint??null,buildFillsInPaint:b.__c?.buildFillsInPaint??null,warmComplete:b.__c?.warmComplete??null,recordsStarted:b.__c?.recordsStarted??null,recordsMax:b.__c?.recordsMax??null,lastOffPaintOrdinal:b.lastOffPaintPaint??null,lastOffPaintAgeMs:b.lastOffPaintMs===null?null:+(b.nowMs-b.lastOffPaintMs).toFixed(1)},
    lateAttrib:{lateFillInPaint:delta(lastStart,b,'lateFillIn'),lateFillOffPaint:delta(lastStart,b,'lateFillOff'),lateReserveInPaint:delta(lastStart,b,'lateReserveIn'),lateAnyInPaint:delta(lastStart,b,'lateAnyIn'),lateFillInPaintTotal:b.lateFillIn||0,lateFillOffPaintTotal:b.lateFillOff||0,forcedLateMisses:b.forcedLateMisses||0},
    workingSet:(function(){const c=b.cells||{};const ks=Object.keys(c);let tot=0,by=0;for(const k of ks){tot+=c[k].n;by+=c[k].bytes;}
      const byFreq=ks.slice().sort((x,y)=>c[y].n-c[x].n), byFirst=ks.slice().sort((x,y)=>c[x].first-c[y].first);
      const curve=(ord)=>{let cb=0,cn=0;const pts=[];for(const k of ord){cb+=c[k].bytes;cn+=c[k].n;pts.push([+(cb/1048576).toFixed(3),+(cn/Math.max(1,tot)).toFixed(4)]);}return pts;};
      const need=(pts,f)=>{for(const p of pts)if(p[1]>=f)return p[0];return null;};
      const cf=curve(byFreq),co=curve(byFirst);
      return {allTimeDistinct:b.allN||0,allTimeMb:+((b.allBytes||0)/1048576).toFixed(3),winWarm:b.winWarm||0,winCold:b.winCold||0,idealHitPct:+(100*(b.winWarm||0)/Math.max(1,(b.winWarm||0)+(b.winCold||0))).toFixed(2),compulsoryMissPct:+(100*(b.winCold||0)/Math.max(1,(b.winWarm||0)+(b.winCold||0))).toFixed(2),distinctCells:ks.length,demands:tot,totalMb:+(by/1048576).toFixed(3),mbFor90pctFreqRanked:need(cf,0.90),mbFor90pctFirstDemand:need(co,0.90),mbFor50pctFreqRanked:need(cf,0.50),curveFreq:cf.filter((_,i)=>i%Math.max(1,Math.ceil(ks.length/12))===0)};})(),
    total:{offPaintPerSec:rate(a,b,'kOff',totalSec),inPaintPerPaint:+(delta(a,b,'kIn')/paints).toFixed(4)}};
  row.r19={recordBytesCached:b.__c?.recordBytesCached??null,harnessAllocatedRecordBytes:b.__observedInstrument?.recordBytes??null,cachedEqualsWalked:(b.__c?.recordBytesCached===undefined)?null:(b.__c.recordBytesCached===b.__observedInstrument?.recordBytes),
    walkIters:b.__c?.recordByteSheetWalkIters??null,walkItersInPaint:b.__c?.recordByteWalkItersInPaint??null,lateMissesArm:cdelta(a,b,'directBodyCells')+cdelta(a,b,'directRimCells'),
    observedLast10GrowthPct:(function(){const x=lastStart.__observedInstrument?.totalBytes||0,y=b.__observedInstrument?.totalBytes||0;return x>0?+(100*(y-x)/x).toFixed(3):null;})(),
    paintsPerSecLast10:+(delta(lastStart,b,'paints')/lastSec).toFixed(3),lateEvictedArm:cdelta(a,b,'lateEvicted'),forcewant:(CONTROL==='a3force'||CONTROL==='cA4')};
  row.launchedCmdline=launchedCmd;row.launchedFlagsOk=launchedFlagsOk;   /* ROUND 20 MINOR 6 */
  /* ROUND 20 R20-1 / E1: the A4 row, MEASURED vs PROJECTED, labelled; the U3 last-30-s terms; the strip count */
  { const I=b.__observedInstrument||{}, measured=(I.totalBytes||0)/1048576, x30=last30&&last30.__observedInstrument?last30.__observedInstrument.totalBytes:null;
    row.a4r20={unit:'MiB (bytes/1048576)',MEASURED_twoFigureMiB:+measured.toFixed(3),PROJECTED_sixFigureMiB_x3_notMeasured:+(measured*3).toFixed(3),figuresMeasured:2,
      instrument:'allocated strips (d.img/d.rim, cellW x frames x cellH x 4) + settled late bitmaps (W x H x 4), harness walk, never the constant',
      strips:I.recordAllocations??null,recordBytes:I.recordBytes??null,lateBytes:I.lateBytes??null,lateAllocations:I.lateAllocations??null,
      last30:last30?{secs:+((t1-tLast30)/1000).toFixed(1),observedGrowthPct:x30>0?+(100*((I.totalBytes||0)-x30)/x30).toFixed(3):null,lateEvictedDelta:(b.__c?.lateEvicted??0)-(last30.__c?.lateEvicted??0),lateEvictedPresent:typeof b.__c?.lateEvicted==='number',paints:(b.paints||0)-(last30.paints||0)}:null,
      armSecs:+totalSec.toFixed(1),paintsPerSec:row.paintsPerSec,lateEvictedArm:cdelta(a,b,'lateEvicted'),control:CONTROL||null}; }
  const cs=b.cells||{};const ordk=Object.keys(cs).sort((x,y)=>cs[y].n-cs[x].n).slice(0,40);
  const topCells={};for(const k of ordk)topCells[k]=cs[k];
  writeFileSync(join(OUT,`vero-${TAG}.json`),JSON.stringify({row,topCells,drawnLast:b.drawn,clipsLast:b.clips},null,1));
  console.log(JSON.stringify(row,null,1));
} finally {
  try{if(browser)await browser.close()}catch{}
  await closeServer();
}
