/* ROUND 14 · ITEM D / coordinator(1) — is the off-paint fill slice actually bounded?
 * Arms: control (untouched tree) vs inject (s41DispCellFill returns false on every lazy fill).
 * Reads fillSliceMsMax / fillSlices / fillsOffPaint / fillQueued from the product's own census. */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { execSync } from 'node:child_process';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT=Number(process.env.PORT_XL||5330), OUT=process.env.VOUT||'slice-out';
const ARM=process.env.VARM||'control', SECS=Number(process.env.VSECS||25), THR=Number(process.env.VTHR||1);
mkdirSync(OUT,{recursive:true});
const chromeExeBeforeLaunch=execSync('tasklist /FI "IMAGENAME eq chrome.exe" /FO CSV /NH',{encoding:'utf8'}).split(/\r?\n/).filter(x=>/^"chrome.exe"/i.test(x)).length;
const browser=await puppeteer.launch({executablePath:CHROME,headless:false,
  args:['--window-size=1616,1020','--force-color-profile=srgb','--disable-lcd-text'],
  defaultViewport:{width:1600,height:900,deviceScaleFactor:1}});
const page=(await browser.pages())[0];
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
const displayRefresh=await page.evaluate(()=>new Promise(res=>{const d=[];let last=0;function f(ts){if(last)d.push(ts-last);last=ts;if(d.length<90)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];res({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
if(ARM==='inject') await page.evaluateOnNewDocument(()=>{
  const q=[]; window.__heldIdle=q;
  window.requestIdleCallback=function(cb){q.push(cb);return q.length;};
  window.cancelIdleCallback=function(){};
});
const cdp=await page.target().createCDPSession();
if(THR>1) await cdp.send('Emulation.setCPUThrottlingRate',{rate:THR});
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`,{waitUntil:'load'});
await page.waitForFunction('window.BOARD_XL_READY===true',{timeout:30000});
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:60000});
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready',{timeout:60000});
await page.evaluate('window.SwoobahXLPlay.startRound()');
/* let it settle, then arm and watch a long window of real paints */
await new Promise(r=>setTimeout(r,10000));
const before=await page.evaluate('JSON.parse(JSON.stringify(window.SwoobahXLPlay.__castS41().dispCache))');
if(ARM==='inject') await page.evaluate(`(function(){window.__failFill=true;var q=window.__heldIdle||[];var cb=q.shift();if(cb)cb({didTimeout:true,timeRemaining:function(){return 0;}});})()`);
const t0=Date.now();
await new Promise(r=>setTimeout(r,SECS*1000));
const secs=(Date.now()-t0)/1000;
const after=await page.evaluate('JSON.parse(JSON.stringify(window.SwoobahXLPlay.__castS41().dispCache))');
const failed=await page.evaluate('window.__failedFills || 0');
/* is the page still painting? */
const alive=await page.evaluate(`(function(){return new Promise(function(res){var n=0;var f=function(){n++;if(n<12)requestAnimationFrame(f);else res(n);};requestAnimationFrame(f);setTimeout(function(){res(n);},1500);});})()`);
const row={arm:ARM,throttle:THR,chromeExeBeforeLaunch,displayRefresh,secs:+secs.toFixed(1),pageErrors:errs.length,rafFramesIn1_5s:alive,failedFills:failed,
  fillSliceMsMax:{before:before.fillSliceMsMax,after:after.fillSliceMsMax},
  fillSlices:{before:before.fillSlices,after:after.fillSlices},
  fillsOffPaint:{before:before.fillsOffPaint,after:after.fillsOffPaint},
  fillsInPaint:{before:before.fillsInPaint,after:after.fillsInPaint},
  fillQueued:{before:before.fillQueued,after:after.fillQueued},
  fillWants:{before:before.fillWants,after:after.fillWants},
  fillDropped:{before:before.fillDropped,after:after.fillDropped},
  directCells:{before:before.directCells,after:after.directCells},
  totalMb:{before:before.totalMb,after:after.totalMb}};
const ceil=2*(after.fillSliceBudgetMs||before.fillSliceBudgetMs||2); row.criterion='fillSliceMsMax <= 2 x budget'; row.ceilingMs=ceil; row.verdict=after.fillSliceMsMax<=ceil?'GREEN':'RED';
writeFileSync(`${OUT}/slice-${ARM}-${THR}x.json`,JSON.stringify({row,before,after},null,1));
console.log(JSON.stringify(row));
await browser.close();
if(row.verdict==='RED') process.exitCode=1;
