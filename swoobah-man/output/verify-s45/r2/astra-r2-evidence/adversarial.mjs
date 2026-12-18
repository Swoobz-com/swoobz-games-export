import puppeteer from 'puppeteer-core';
import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:net';
const E=dirname(fileURLToPath(import.meta.url)),G=resolve(E,'../../../..'),PORT=5197;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const playHook=`root.__astraShot = {
 queue: function(cw){var sh=CS41().__sheets(), selected=null;for(var f in sh)for(var c in sh[f])for(var s in sh[f][c]){var r=sh[f][c][s];if(r.img&&!r.loop&&r.scale>1&&(!selected||r.frames<selected.frames))selected=r;}
 if(!selected)throw Error('no one-shot');var h=s41DispHeight(selected,cw);if(s41DispFind(selected,cw,h))throw Error('size already cached');s41DispQueueShot(selected,cw,h);return {figure:selected.figure,clip:selected.clip,skin:selected.skin,key:cw+'x'+h,frames:selected.frames};},
 ready: function(){return s41DispShotQueue.every(function(v,i){return i%2===0||v.ready;});},
 census: function(){return {paintDepth:s41DispPaintDepth,draining:s41DispDraining,building:s41DispBuilding,oneShotQueued:s41DispShotQueue.length/2,queued:s41DispQueue.length/3,syncBuilds:s41DispSyncBuilds,built:s41DispBuilt,deadline:s41DispShotDeadline,attempted:s41DispShotAttempted,inBlit:s41DispInBlit};}
};`;
const lightHook=`root.__astraLightOwners=function(){return {owners:[lightLayer.cur&&lightLayer.cur.src,lightLayer.old&&lightLayer.old.src,lightLayer.build&&lightLayer.build.source].filter(Boolean),pool:lightLayer.canvases.length,old:!!lightLayer.old,frame:lightLayer.frame,adopted:lightLayer.adopted,building:!!lightLayer.build,paintsLast:lightLayer.paintsLast};};`;
let b=null,srv=null;
const errs=[];
try{
 const n=createServer();await new Promise((r,j)=>{n.once('error',j);n.listen(PORT,'127.0.0.1',r);});await new Promise(r=>n.close(r));
 srv=spawn(process.execPath,[resolve(G,'serve.mjs'),String(PORT)],{cwd:G,stdio:'ignore'});console.log('OWN_SERVER_PID',srv.pid);
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:5197/boardxl.html')).ok)break;}catch{}await sleep(100);}
 b=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:false,defaultViewport:{width:1600,height:900,deviceScaleFactor:1},args:['--window-size=1616,1020','--force-color-profile=srgb','--disable-lcd-text']});
 async function open(query){const p=await b.newPage();await p.bringToFront();p.on('pageerror',e=>{errs.push(e.message);console.log('PAGEERROR',e.message);});await p.setRequestInterception(true);p.on('request',req=>{
 const url=new URL(req.url());let file,anchor,hook;
 if(url.pathname==='/js/xlplay.js'){file='js/xlplay.js';anchor='  root.SwoobahXLPlay = {';hook=playHook;}
 if(url.pathname==='/js/boardxl.js'){file='js/boardxl.js';anchor='  root.SwoobahBoardXL = {';hook=lightHook;}
 if(file){const src=readFileSync(resolve(G,file),'utf8');if(!src.includes(anchor))throw Error('hook anchor missing');req.respond({status:200,contentType:'text/javascript',body:src.replace(anchor,hook+anchor)});}else req.continue();});
 await p.evaluateOnNewDocument(()=>{
  window.__astraBM={items:[],created:0,closed:0,doubleClose:0,drawClosed:0};const track=window.__astraBM;
  const make=window.createImageBitmap.bind(window);window.createImageBitmap=function(...args){const own=new Error().stack.includes('buildSlice');return make(...args).then(bm=>{if(own){track.items.push(bm);track.created++;}return bm;});};
  const close=ImageBitmap.prototype.close;ImageBitmap.prototype.close=function(){if(track.items.includes(this)){if(this.width===0)track.doubleClose++;else track.closed++;}return close.call(this);};
  const draw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(...a){if(a[0] instanceof ImageBitmap&&a[0].width===0)track.drawClosed++;return draw.apply(this,a);};
  if(window.OffscreenCanvas){const transfer=OffscreenCanvas.prototype.transferToImageBitmap;OffscreenCanvas.prototype.transferToImageBitmap=function(){const bm=transfer.call(this);if(new Error().stack.includes('buildSlice')){track.items.push(bm);track.created++;}return bm;};}
 });
 await p.goto('http://127.0.0.1:5197/boardxl.html?'+query,{waitUntil:'load'});
 await p.waitForFunction('window.BOARD_XL_READY&&window.SwoobahBoardXL.pelletsReady()&&window.SwoobahXLPlay.__artReady().all&&window.SwoobahXLPlay.__warmReady().ghosts>0',{timeout:120000});
 if(query.includes('cast=s41'))await p.waitForFunction('window.SwoobahXLPlay.__castS41().ready',{timeout:120000});
 await p.evaluate(()=>{const P=window.SwoobahXLPlay;P.__setManual(true);window.pinDrift(0);P.__pinClock(24000);if(P.__castSet()==='s41')P.__s41DispWarm();});
 if(query.includes('cast=s41'))await p.waitForFunction('window.__astraShot.census().building===0&&window.__astraShot.census().queued===0&&window.__astraShot.census().oneShotQueued===0',{timeout:120000});
 await sleep(400);return p;
 }
 const p=await open('cast=s41&drawn=on');
 const records=[];
 for(const width of [11,12,13]){
  const r=await p.evaluate(async width=>{
   const P=window.SwoobahXLPlay,B=window.SwoobahBoardXL,A=window.__astraShot,cv=document.getElementById('screen'),g=cv.getContext('2d');
   const paint=()=>{B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()});P.draw(g);};
   const before=A.census(),q=A.queue(width);for(let i=0;i<100&&!A.ready();i++)await new Promise(r=>setTimeout(r,1));if(!A.ready())throw Error('decode never ready');
   const native=CanvasRenderingContext2D.prototype.drawImage;let throws=0,caught=null,stack=null;
   CanvasRenderingContext2D.prototype.drawImage=function(...args){const st=new Error().stack;if(!throws&&st.includes('s41DispDrawCopy')&&st.includes('s41DispBuildShot')){throws++;stack=st;throw Error('ASTRA_THROW_ONCE_DRAW_COPY');}return native.apply(this,args);};
   try{paint();}catch(e){caught=e.message;}finally{CanvasRenderingContext2D.prototype.drawImage=native;}
   const afterThrow=A.census(),history=[];for(let i=0;i<25;i++){paint();history.push(A.census());}
   const after25=A.census();return {width,q,before,throws,caught,stack,afterThrow,after25,minBuilding:Math.min(...history.map(x=>x.building)),maxDepth:Math.max(...history.map(x=>x.paintDepth)),completed:after25.built-before.built};
  },width);records.push(r);console.log('THROW_ONCE',JSON.stringify(r));
 }
 const budget=await p.evaluate(async()=>{
  const A=window.__astraShot,P=window.SwoobahXLPlay,B=window.SwoobahBoardXL,cv=document.getElementById('screen'),g=cv.getContext('2d');
  const paint=()=>{B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()});P.draw(g);};
  A.queue(14);A.queue(15);for(let i=0;i<100&&!A.ready();i++)await new Promise(r=>setTimeout(r,1));
  const before=A.census(),native=CanvasRenderingContext2D.prototype.getImageData;let failedProofs=0;
  CanvasRenderingContext2D.prototype.getImageData=function(...args){if(new Error().stack.includes('s41DispProved')){failedProofs++;const t=performance.now();while(performance.now()-t<4){}return {data:new Uint8ClampedArray(this.canvas.width*this.canvas.height*4)};}return native.apply(this,args);};
  try{paint();}finally{CanvasRenderingContext2D.prototype.getImageData=native;}
  const afterFailedPaint=A.census();for(let i=0;i<25;i++)paint();return {before,failedProofs,afterFailedPaint,after25:A.census()};
 });console.log('FAILED_PROOF_BUDGET',JSON.stringify(budget));
 await sleep(300);console.log('POST_ASYNC_CENSUS',JSON.stringify(await p.evaluate('window.__astraShot.census()')));
 await p.screenshot({path:resolve(E,'s41-after-throw.png')});await p.close();
 const control=await open('cast=s41&shotsync=on');const ctl=await control.evaluate('window.__astraShot.census()');console.log('SHOTSYNC_CONTROL',JSON.stringify(ctl));await control.close();
 const leaks=[];
 for(const kind of ['bitmap','offbitmap','canvas','offscreen']){
  const page=await open('cast=s38&lightsrc='+kind);
  const r=await page.evaluate(async kind=>{
   const B=window.SwoobahBoardXL,cv=document.getElementById('screen'),g=cv.getContext('2d'),all=new Uint8Array(B.MOVE.rows*B.MOVE.cols);all.fill(1);
   B.driftLive(false);const before=B.__lightsLayer();B.driftLive(true);let maxLive=0,maxUnowned=0,maxPool=0,direct=0,blits=0,maxError=0,unownedSteps=[],snapshots=[];
   for(let step=0;step<602;step++){
    B.camClock((step%301)*50);B.layout(cv.width,cv.height);const a=B.__lightsLayer();B.drawBoardMarks(g,0,all);const z=B.__lightsLayer();if(z.blits>a.blits){blits++;maxError=Math.max(maxError,Math.abs(z.errPx));}else direct++;
    await new Promise(r=>setTimeout(r,5));const own=window.__astraLightOwners(),t=window.__astraBM,live=t.items.filter(b=>b.width>0),unowned=live.filter(b=>!own.owners.includes(b));
    maxLive=Math.max(maxLive,live.length);maxUnowned=Math.max(maxUnowned,unowned.length);maxPool=Math.max(maxPool,own.pool);if(unowned.length)unownedSteps.push(step);
    if(step===0||step===300||step===601)snapshots.push({step,builds:z.builds,adopted:own.adopted,created:t.created,closed:t.closed,live:live.length,unowned:unowned.length,pool:own.pool});
   }
   const after=B.__lightsLayer(),t=window.__astraBM,own=window.__astraLightOwners();B.driftLive(false);
   return {kind,actual:after.src,beforeBuilds:before.builds,blits,direct,maxError,maxLive,maxUnowned,maxPool,unownedSteps,snapshots,created:t.created,closed:t.closed,doubleClose:t.doubleClose,drawClosed:t.drawClosed,paintsLast:own.paintsLast,uploadInFrame:after.uploadInFrame};
  },kind);leaks.push(r);console.log('LIGHT_OWNERSHIP',JSON.stringify(r));await page.close();
 }
 const out={records,budget,control:ctl,leaks,pageerrors:errs};writeFileSync(resolve(E,'adversarial.json'),JSON.stringify(out,null,2));
 const clean=x=>x.paintDepth===0&&!x.draining&&x.building===0&&x.oneShotQueued===0&&x.queued===0&&x.deadline===0&&!x.attempted;
 const ok=records.every(r=>r.throws===1&&r.caught==='ASTRA_THROW_ONCE_DRAW_COPY'&&r.afterThrow.paintDepth===0&&!r.afterThrow.draining&&r.afterThrow.building===1&&r.afterThrow.oneShotQueued===1&&clean(r.after25)&&r.completed===1&&r.minBuilding>=0)&&budget.failedProofs===1&&budget.afterFailedPaint.building===2&&clean(budget.after25)&&ctl.syncBuilds>0&&leaks.every(l=>l.kind===l.actual&&l.maxUnowned===0&&l.doubleClose===0&&l.drawClosed===0&&l.maxError<=0.5)&&errs.length===0;
 console.log('ADVERSARIAL_VERDICT',ok?'PASS':'FAIL');process.exitCode=ok?0:1;
}finally{if(b)await b.close();if(srv&&srv.exitCode===null){const exit=new Promise(r=>srv.once('exit',r));srv.kill();await exit;console.log('OWN_SERVER_CLOSED',srv.pid);}}
