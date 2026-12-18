/* ROUND 14 · ITEM B / coordinator(4) — MY OWN in-paint churn count, tree-agnostic.
 * Instruments the PROTOTYPES before any page script runs, and attributes every call to IN-PAINT
 * (inside a rAF callback) or OFF-PAINT by wrapping requestAnimationFrame first. Identical wrapper on
 * every tree, so HEAD and r13 are measured by the same ruler and no product counter is an input. */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { execSync } from 'node:child_process';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT=Number(process.env.PORT_XL||5350), OUT=process.env.VOUT||'churn-out';
const TAG=process.env.VTAG||'x', SECS=Number(process.env.VSECS||50), PHONE=process.env.VPHONE==='1';
const CONTROL=process.env.VCONTROL||'', THR=Number(process.env.VTHR||4), SETTLE_MS=Number(process.env.VSETTLE_MS||10000);
if(CONTROL&&!['phonewant','prewarmoff'].includes(CONTROL)) throw new Error('bad VCONTROL '+CONTROL);
mkdirSync(OUT,{recursive:true});
const browser=await puppeteer.launch({executablePath:CHROME,headless:false,
  args:['--window-size=1616,1020','--force-color-profile=srgb','--disable-lcd-text'],
  defaultViewport:PHONE?{width:412,height:915,deviceScaleFactor:2.625,isMobile:true,hasTouch:true}:{width:1600,height:900,deviceScaleFactor:1}});
const page=(await browser.pages())[0];
const cdp=await page.target().createCDPSession(); if(THR>1) await cdp.send('Emulation.setCPUThrottlingRate',{rate:THR});
const chromeExeBeforeLaunch=execSync('tasklist /FI "IMAGENAME eq chrome.exe" /FO CSV /NH',{encoding:'utf8'}).split(/\r?\n/).filter(x=>/^"chrome.exe"/i.test(x)).length;
const displayRefresh=await page.evaluate(()=>new Promise(res=>{const d=[];let last=0;function f(ts){if(last)d.push(ts-last);last=ts;if(d.length<90)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];res({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.evaluateOnNewDocument(`(function(){
  var W = window; W.__V = { inPaint:0, rafDepth:0, paints:0,
    kIn:0, kOff:0,        /* OFF-SCREEN drawImage (canvas dest not the visible screen) */
    sIn:0, sOff:0,        /* screen drawImage */
    gIn:0, gOff:0, gMpxIn:0, gMpxOff:0,   /* getImageData */
    pIn:0, pOff:0,        /* toDataURL */
    rafCalls:0 };
  var raf = W.requestAnimationFrame.bind(W);
  W.requestAnimationFrame = function(cb){ return raf(function(t){ W.__V.rafDepth++; W.__V.rafCalls++;
    try { return cb(t); } finally { W.__V.rafDepth--; } }); };
  var P = CanvasRenderingContext2D.prototype;
  var di = P.drawImage;
  P.drawImage = function(){ var V=W.__V, onScreen = this.canvas && this.canvas.id === 'screen';
    if (V.rafDepth>0) { if (onScreen) V.sIn++; else V.kIn++; } else { if (onScreen) V.sOff++; else V.kOff++; }
    return di.apply(this, arguments); };
  var gid = P.getImageData;
  P.getImageData = function(x,y,w,h){ var V=W.__V, mpx=(w*h)/1e6;
    if (V.rafDepth>0){ V.gIn++; V.gMpxIn+=mpx; } else { V.gOff++; V.gMpxOff+=mpx; }
    return gid.apply(this, arguments); };
  var tdu = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function(){ var V=W.__V;
    if (V.rafDepth>0) V.pIn++; else V.pOff++; return tdu.apply(this, arguments); };
})()`);
const query=CONTROL==='phonewant'?'&dispforcewant=on':CONTROL==='prewarmoff'?'&dispready=off':'';
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on${query}`,{waitUntil:'load'});
await page.waitForFunction('window.BOARD_XL_READY===true',{timeout:30000});
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:60000});
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready',{timeout:60000});
await page.evaluate(`(function(){var P=window.SwoobahXLPlay,o=P.draw;P.draw=function(){window.__V.paints++;return o.apply(this,arguments);};})()`);
await page.evaluate('window.SwoobahXLPlay.startRound()');
await new Promise(r=>setTimeout(r,SETTLE_MS));               // settle
const snap=()=>page.evaluate(`(function(){var o=JSON.parse(JSON.stringify(window.__V));
  var C=window.SwoobahXLPlay.__castS41().dispCache; o.__c=JSON.parse(JSON.stringify(C)); return o;})()`);
const a=await snap(); const t0=Date.now();
await new Promise(r=>setTimeout(r,Math.max(0,SECS-10)*1000));
const c10=await snap(), t10=Date.now();
await new Promise(r=>setTimeout(r,Math.min(10,SECS)*1000));
const b=await snap(); const secs=(Date.now()-t0)/1000, lastSecs=(Date.now()-t10)/1000;
const per=(k)=>+(((b[k]-a[k])/secs)).toFixed(2);
const cd=(k)=>(b.__c[k]===undefined?null:(typeof b.__c[k]==='number'?+(((b.__c[k]-(a.__c[k]||0))/secs)).toFixed(2):b.__c[k]));
const lastPer=(k)=>+(((b[k]-c10[k])/lastSecs)).toFixed(2);
const lastCd=(k)=>(b.__c[k]===undefined?null:+(((b.__c[k]-(c10.__c[k]||0))/lastSecs)).toFixed(2));
const paints=Math.max(1,b.paints-a.paints), lastPaints=Math.max(1,b.paints-c10.paints);
const row={tag:TAG,phone:PHONE,control:CONTROL||null,throttle:THR,settleMs:SETTLE_MS,chromeExeBeforeLaunch,displayRefresh,secs:+secs.toFixed(1),pageErrors:errs.length,
  paintsPerSec:per('paints'),
  OFFSCREEN_drawImage_IN_PAINT_per_s: per('kIn'),
  OFFSCREEN_drawImage_OFF_PAINT_per_s: per('kOff'),
  screen_drawImage_in_paint_per_s: per('sIn'),
  getImageData_in_paint_per_s: per('gIn'), readback_Mpx_in_paint_per_s: +(((b.gMpxIn-a.gMpxIn)/secs)).toFixed(4),
  getImageData_off_paint_per_s: per('gOff'), readback_Mpx_off_paint_per_s: +(((b.gMpxOff-a.gMpxOff)/secs)).toFixed(4),
  toDataURL_per_s: +(((b.pIn+b.pOff-a.pIn-a.pOff)/secs)).toFixed(3),
  product_fillsInPaint_per_s: cd('fillsInPaint'), product_fillsOffPaint_per_s: cd('fillsOffPaint'),
  product_directCells_per_s: cd('directCells'), product_builtEver_per_s: cd('builtEver'),
  product_rebuilt_per_s: cd('rebuilt'), product_cellFills_per_s: cd('cellFills'),
  product_scratchBlits_per_s: cd('scratchBlits'), product_rimScratchBlits_per_s: cd('rimScratchBlits'),
  product_fillSliceMsMax: b.__c.fillSliceMsMax, product_totalMb:[a.__c.totalMb,b.__c.totalMb],
  offscreen_drawImage_PER_PAINT: +(((b.kIn-a.kIn)/paints)).toFixed(2),
  last10_offscreen_drawImage_PER_PAINT:+(((b.kIn-c10.kIn)/lastPaints)).toFixed(2),
  last10_product_directCells_PER_PAINT:+(((b.__c.directCells-c10.__c.directCells)/lastPaints)).toFixed(2),
  last10_paintsPerSec:lastPer('paints'), last10_product_directCells_per_s:lastCd('directCells')};
let pass=false,criterion='';
if(PHONE){pass=row.offscreen_drawImage_PER_PAINT===0&&row.product_directCells_per_s===0;criterion='phone offscreen/paint and directCells/s both 0';}
else{pass=row.last10_product_directCells_PER_PAINT<=0.05&&row.offscreen_drawImage_PER_PAINT<=6.19;criterion='desktop last10 directCells/paint <=0.05 and pooled offscreen/paint <=6.19';}
row.criterion=criterion; row.verdict=pass?'GREEN':'RED';
writeFileSync(`${OUT}/churn-${TAG}${PHONE?'-phone':''}.json`,JSON.stringify({row,a,c10,b},null,1));
console.log(JSON.stringify(row,null,1));
await browser.close();
if(!pass) process.exitCode=1;
