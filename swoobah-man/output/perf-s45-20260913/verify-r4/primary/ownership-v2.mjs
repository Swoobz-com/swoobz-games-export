import puppeteer from 'puppeteer-core';
import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
const game='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const out=game+'/output/perf-s45-20260913/verify-r4/primary/ownership-v2.json';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const source=readFileSync(game+'/js/xlplay.js','utf8');
const hook='root.__verifyOwnership=function(){var sh=CS41().__sheets(),records=0,building=0,orphans=[];for(var f in sh)for(var c in sh[f])for(var s in sh[f][c])for(var d of sh[f][c][s].disp||[]){records++;if(d.building){building++;if(s41DispShotQueue.indexOf(d)<0)orphans.push({f:f,c:c,s:s,key:d.key,loop:sh[f][c][s].loop,img:!!d.img});}}return {records:records,building:building,orphans:orphans,shotPairs:s41DispShotQueue.length/2,scanTriples:s41DispQueue.length/3,census:s41DispCensus()}};';
const injected=source.replace('  function s41DispCensus() {',hook+'\n  function s41DispCensus() {');
const srv=spawn(process.execPath,[game+'/serve.mjs','5262'],{cwd:game,stdio:'ignore'});
let browser;
try{
for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:5262/boardxl.html')).ok)break}catch{}await sleep(100)}
browser=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:false,defaultViewport:{width:1600,height:900,deviceScaleFactor:1},args:['--window-size=1616,1020','--force-color-profile=srgb']});
const page=(await browser.pages())[0];await page.setRequestInterception(true);page.on('request',r=>r.url().includes('/js/xlplay.js')?r.respond({status:200,contentType:'text/javascript',body:injected}):r.continue());
await page.goto('http://127.0.0.1:5262/boardxl.html?cast=s41&drawn=on',{waitUntil:'load'});
await page.waitForFunction('window.BOARD_XL_READY && SwoobahXLPlay.__artReady().all && SwoobahXLPlay.__castS41().ready',{timeout:120000});
await page.evaluate(()=>{SwoobahXLPlay.startRound();window.__steer=setInterval(()=>SwoobahXLPlay.setWant('right'),150)});
await page.waitForFunction('SwoobahXLPlay.roundRunning()',{timeout:15000});await sleep(10000);
const afterPlay=await page.evaluate(()=>window.__verifyOwnership());
await page.evaluate(()=>{clearInterval(window.__steer);window.requestAnimationFrame=()=>0;window.pinDrift(0)});await sleep(250);
const trace=JSON.parse(readFileSync(game+'/output/live-s41/trace-live.json','utf8'));
const samples=[];
for(let i=0;i<24;i++){
const st=trace[[0,30,59,88][i%4]],cam=i%2?3750:0;
samples.push(await page.evaluate((st,cam)=>{
const P=SwoobahXLPlay,B=SwoobahBoardXL,p=P.__play();p.ghosts=JSON.parse(JSON.stringify(st.ghosts));for(const k of ['col','row','prog','dir','want','facing','walkCells','tik'])p[k]=st[k];P.__pinClock(st.clockMs);B.camClock(cam);P.__s41Drawn(0);const cv=document.getElementById('screen'),g=cv.getContext('2d');B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()});P.draw(g);
return {cam,clockMs:st.clockMs,drawn:[0,1,2,3].map(i=>P.__s41Drawn(i)),ownership:window.__verifyOwnership()};
},st,cam));await sleep(350);
}
for(let i=0;i<30;i++){await page.evaluate(()=>{const P=SwoobahXLPlay,B=SwoobahBoardXL,cv=document.getElementById('screen'),g=cv.getContext('2d');B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()});P.draw(g)});await sleep(50)}const final=await page.evaluate(()=>window.__verifyOwnership());
writeFileSync(out,JSON.stringify({afterPlay,samples,final},null,2));
console.log('afterPlay',JSON.stringify(afterPlay));console.log('final',JSON.stringify(final));
for(const [i,s] of samples.entries())console.log('two-width',i,'cam',s.cam,'drawn',JSON.stringify(s.drawn),'building',s.ownership.building,'orphans',JSON.stringify(s.ownership.orphans),'async',s.ownership.census.oneShotAsync,'cancelled',s.ownership.census.cancelledQueued);
if(afterPlay.building||afterPlay.orphans.length||final.building||final.orphans.length)process.exitCode=1;
}finally{if(browser)await browser.close();srv.kill()}
