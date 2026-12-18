/* ROUND 15 item 4b — tree-agnostic slice guard control.
 * Injection is installed with evaluateOnNewDocument and wraps the public draw entry. Once armed,
 * it nulls the source Images only AFTER a real paint has populated the fill queue. Subsequent
 * s41DispCellFill calls therefore return false on every queued lazy cell on any cache tree. No
 * product hook is required. Held idle callbacks are released one at a time on a timer. */
import puppeteer from 'puppeteer-core';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const GAME=resolve(process.env.VGAME||''), MD5=process.env.VMD5||'', PORT=Number(process.env.VPORT||5460);
const OUT=resolve(process.env.VOUT||'slice15-out'), TAG=process.env.VTAG||'x', ARM=process.env.VARM||'control';
const PLAY_OVERRIDE=process.env.VPLAY?resolve(process.env.VPLAY):'';
const THR=Number(process.env.VTHR||4), SECS=Number(process.env.VSECS||25);
if(!GAME||!MD5)throw new Error('VGAME and VMD5 required'); if(!['control','inject'].includes(ARM))throw new Error('bad VARM');
mkdirSync(OUT,{recursive:true}); const hash=b=>createHash('md5').update(b).digest('hex');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const chromeCount=()=>Number(execFileSync('powershell.exe',['-NoProfile','-Command',"(Get-Process chrome -ErrorAction SilentlyContinue|Measure-Object).Count"],{encoding:'utf8'}).trim());
let server,browser,closed=false; const close=()=>new Promise(res=>{if(!server||closed)return res();closed=true;try{server.closeAllConnections();server.close(res)}catch{res()}});
try{
 server=createServer((q,r)=>{try{const rel=normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/,'')||'index.html';const f=resolve(join(GAME,rel));if(!f.startsWith(GAME)){r.writeHead(403).end();return}const source=(PLAY_OVERRIDE&&rel.endsWith('xlplay.js'))?PLAY_OVERRIDE:f;const b=readFileSync(source);r.writeHead(200,{'content-type':mime[extname(f)]||'application/octet-stream','cache-control':'no-store'});r.end(b)}catch{r.writeHead(404).end()}});
 await new Promise((res,rej)=>{server.once('error',rej);server.listen(PORT,'127.0.0.1',res)});
 const served=await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`).then(async r=>Buffer.from(await r.arrayBuffer())); const servedMd5=hash(served); if(servedMd5!==MD5)throw new Error(`md5 ${servedMd5} != ${MD5}`);
 const chromeExeBeforeLaunch=chromeCount();
 const osDisplays=execFileSync('powershell.exe',['-NoProfile','-Command',"Get-CimInstance Win32_VideoController|Select Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status|ConvertTo-Json -Compress"],{encoding:'utf8'}).trim();
 browser=await puppeteer.launch({executablePath:CHROME,headless:false,args:['--window-size=1616,1020','--force-color-profile=srgb','--disable-lcd-text'],defaultViewport:{width:1600,height:900,deviceScaleFactor:1}});
 const page=(await browser.pages())[0], errs=[]; page.on('pageerror',e=>errs.push(e.message));
 const cdp=await page.target().createCDPSession(); if(THR>1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:THR});
 if(ARM==='inject')await page.evaluateOnNewDocument(()=>{
   const held=[]; window.__heldIdle15=held; window.__slice15={armed:false,fired:0,nulled:0,released:0,failedReads:0};
   window.requestIdleCallback=function(cb){held.push(cb);return held.length}; window.cancelIdleCallback=function(){};
   let value;
   Object.defineProperty(window,'SwoobahXLPlay',{configurable:true,get(){return value},set(v){
     const orig=v.draw; v.draw=function(){const out=orig.apply(this,arguments);if(window.__slice15.armed&&window.__slice15.fired===0){
       const C=window.SwoobahCastS41,S=C&&C.__sheets?C.__sheets():{};for(const fig in S)for(const clip in S[fig])for(const skin in S[fig][clip]){const rec=S[fig][clip][skin];if(!rec)continue;for(const d of rec.disp||[]){if(d.fillQ&&d.want){d.want.fill(1);let cells=d.cells;Object.defineProperty(d,'cells',{configurable:true,get(){const t=performance.now();while(performance.now()-t<0.04){}window.__slice15.failedReads++;return null},set(v){cells=v}});window.__slice15.nulled++}if(d.rimFillQ){d.rimWant=null}}}
       window.__slice15.fired++;
     }return out}; value=v;
   }});
   window.__releaseSlice15=function(){const timer=setInterval(()=>{const cb=held.shift();if(cb){const C=window.SwoobahCastS41,S=C&&C.__sheets?C.__sheets():{};for(const fig in S)for(const clip in S[fig])for(const skin in S[fig][clip])for(const d of S[fig][clip][skin].disp||[]){if(d.fillQ&&d.want)d.want.fill(1)}window.__slice15.released++;try{cb({didTimeout:true,timeRemaining:()=>0})}catch(e){window.__slice15.lastError=String(e)}}},4);return timer};
 });
 await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`,{waitUntil:'load'});
 await page.waitForFunction('window.BOARD_XL_READY===true',{timeout:30000}); await page.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:60000}); await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready',{timeout:60000});
 const displayRefresh=await page.evaluate(()=>new Promise(res=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<90)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];res({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m),screen:[screen.width,screen.height,devicePixelRatio]})}}requestAnimationFrame(f)}));
 await page.evaluate('window.SwoobahXLPlay.startRound()'); await new Promise(r=>setTimeout(r,ARM==='inject'?2000:10000));
 const snap=()=>page.evaluate(()=>JSON.parse(JSON.stringify(window.SwoobahXLPlay.__castS41().dispCache||{})));
 const before=await snap(); let injected=null;
 if(ARM==='inject'){
   console.log('slice15 stage arm');
   await page.evaluate(()=>{window.__slice15.armed=true});
   await page.waitForFunction('window.__slice15.fired>0',{timeout:5000});
   console.log('slice15 stage fired');
   injected=await page.evaluate(()=>{window.SwoobahXLPlay.__setManual(true);return JSON.parse(JSON.stringify(window.__slice15))});
   console.log('slice15 stage manual');
   await page.evaluate(()=>{window.__releaseSlice15();return true});
   console.log('slice15 stage released');
 }
 await new Promise(r=>setTimeout(r,SECS*1000));
 console.log('slice15 stage snapshot');
 let after=null,hungMs=0;
 try{after=await Promise.race([snap(),new Promise((_,rej)=>setTimeout(()=>rej(new Error('slice snapshot timeout')),5000))])}catch{hungMs=5000}
 if(after&&ARM==='inject')injected=await page.evaluate(()=>JSON.parse(JSON.stringify(window.__slice15)));
 const row={tag:TAG,arm:ARM,treeMd5:servedMd5,throttle:THR,secs:SECS,chromeExeBeforeLaunch,displayRefresh,osDisplays,pageErrors:errs.length,injected,hungMs,
  fillSliceMsMax:{before:before.fillSliceMsMax??null,after:after?.fillSliceMsMax??null},fillSlices:{before:before.fillSlices??null,after:after?.fillSlices??null},
  fillQueued:{before:before.fillQueued??null,after:after?.fillQueued??null},fillWants:{before:before.fillWants??null,after:after?.fillWants??null},fillDropped:{before:before.fillDropped??null,after:after?.fillDropped??null},
  ceilingMs:2*(after?.fillSliceBudgetMs||before.fillSliceBudgetMs||2)};
 row.sliceDelta=row.fillSlices.before===null||row.fillSlices.after===null?null:row.fillSlices.after-row.fillSlices.before;
 row.verdict=hungMs>=5000?'RED-HUNG':ARM==='control'?(row.fillSliceMsMax.after===null?'NO-SLICE-TREE':row.fillSliceMsMax.after<=row.ceilingMs?'GREEN':'RED'):(injected&&injected.fired>0&&injected.nulled>0?(row.fillSliceMsMax.after===null?'INJECTION-FIRED-NO-SLICE-TREE':row.fillSliceMsMax.after<=row.ceilingMs?'GREEN':'RED'):'INJECTION-DID-NOT-FIRE');
 writeFileSync(join(OUT,`slice15-${TAG}.json`),JSON.stringify({row,before,after},null,1)); console.log(JSON.stringify(row,null,1));
 if(hungMs&&browser?.process())browser.process().kill('SIGKILL');
}finally{try{if(browser?.connected)await browser.close()}catch{}await close()}
