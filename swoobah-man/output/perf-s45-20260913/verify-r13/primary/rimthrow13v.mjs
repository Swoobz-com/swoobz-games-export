/* VEROTTY R13 · ITEM D — does a throwing s41DispLandRim escape the paint?
 * Detaches every resident rim strip first so the rim path must be re-entered, then arms the throw
 * and counts (a) throws fired, (b) ESCAPED page errors, (c) canvas state left behind. */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT=Number(process.env.PORT_XL||5340), OUT=process.env.VOUT||'rim-out';
const ARM=process.env.VARM||'inject', SECS=Number(process.env.VSECS||25), TAG=process.env.VTAG||'r13';
mkdirSync(OUT,{recursive:true});
const browser=await puppeteer.launch({executablePath:CHROME,headless:false,
  args:['--window-size=1616,1020','--force-color-profile=srgb','--disable-lcd-text'],
  defaultViewport:{width:1600,height:900,deviceScaleFactor:1}});
const page=(await browser.pages())[0];
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`,{waitUntil:'load'});
await page.waitForFunction('window.BOARD_XL_READY===true',{timeout:30000});
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:60000});
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready',{timeout:60000});
await page.evaluate('window.SwoobahXLPlay.startRound()');
await new Promise(r=>setTimeout(r,5000));
/* detach every resident rim strip so the rim land is re-entered on the next want */
const detached=await page.evaluate(`(function(){
  var S=window.SwoobahCastS41.__sheets(), n=0;
  for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var L=S[f][c][s].disp; if(!L) continue;
    for (var q=0;q<L.length;q++){ var rec=L[q]; if(!rec.disp) continue;
      for (var k in rec.disp){ var d=rec.disp[k]; if(d && d.rim){ d.rim=null; d.rimG=null; d.rimCells=null; d.rimFilled=0; n++; } } } }
  return n; })()`);
const before=await page.evaluate('JSON.parse(JSON.stringify(window.SwoobahXLPlay.__castS41().dispCache))');
if(ARM==='inject') await page.evaluate('window.__rimThrow = true');
await new Promise(r=>setTimeout(r,SECS*1000));
const threw=await page.evaluate('window.__rimThrew || 0');
const after=await page.evaluate('JSON.parse(JSON.stringify(window.SwoobahXLPlay.__castS41().dispCache))');
/* canvas state: a leaked save() shows as a non-identity transform / alpha on the screen context */
const canvasState=await page.evaluate(`(function(){var cv=document.getElementById('screen'),c=cv.getContext('2d');
  var t=c.getTransform?c.getTransform():null; return {alpha:c.globalAlpha,composite:c.globalCompositeOperation,
    transform:t?[t.a,t.b,t.c,t.d,t.e,t.f]:null};})()`);
const alive=await page.evaluate(`(function(){return new Promise(function(res){var n=0;var f=function(){n++;if(n<12)requestAnimationFrame(f);else res(n);};requestAnimationFrame(f);setTimeout(function(){res(n);},1500);});})()`);
const row={tag:TAG,arm:ARM,secs:SECS,rimStripsDetached:detached,throwsFired:threw,escapedPageErrors:errs.length,
  rafFramesIn1_5s:alive,canvasState,
  rimRecords:{before:before.rimRecords,after:after.rimRecords},
  paintSeq:{before:before.paintSeq,after:after.paintSeq},
  fillSlices:{before:before.fillSlices,after:after.fillSlices},
  fillSliceMsMax:{before:before.fillSliceMsMax,after:after.fillSliceMsMax},
  fillsInPaint:{before:before.fillsInPaint,after:after.fillsInPaint},
  firstErrors:errs.slice(0,2)};
writeFileSync(`${OUT}/rim-${TAG}-${ARM}.json`,JSON.stringify({row,before,after},null,1));
console.log(JSON.stringify(row));
await browser.close();
