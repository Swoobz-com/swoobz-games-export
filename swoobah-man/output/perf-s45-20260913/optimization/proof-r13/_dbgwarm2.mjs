import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 5259, GAME='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const sleep=(m)=>new Promise(r=>setTimeout(r,m));
const srv = spawn(process.execPath,[GAME+'/serve.mjs',String(PORT)],{cwd:GAME,stdio:'ignore'});
let b=null;
try{
  await sleep(2500);
  b = await puppeteer.launch({executablePath:CHROME,headless:false,args:['--window-size=1616,1020'],defaultViewport:{width:1600,height:900,deviceScaleFactor:1}});
  const p=(await b.pages())[0];
  p.on('pageerror',e=>console.log('PAGEERROR',e.message));
  await p.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`,{waitUntil:'load'});
  await p.waitForFunction('window.BOARD_XL_READY === true',{timeout:60000});
  await p.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:120000});
  await p.waitForFunction('window.SwoobahXLPlay.__castS41().ready',{timeout:120000});
  await p.evaluate('window.pinDrift(0)');
  await p.evaluate('(function(){var P=window.SwoobahXLPlay;P.startRound();P.__pinClock(24000);})()');
  await p.waitForFunction('window.SwoobahXLPlay.roundRunning()',{timeout:15000});
  await p.evaluate('(function(){ window.requestAnimationFrame = function(){return 0;}; })()');
  const c0 = await p.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
  console.log('after warm: building',c0.building,'queued',c0.queued,'oneShotQueued',c0.oneShotQueued,'fillQueued',c0.fillQueued,'built',c0.built,'builtEver',c0.builtEver);
  for (let i=0;i<12;i++){ await sleep(1000);
    const c = await p.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
    console.log(i,'building',c.building,'queued',c.queued,'oneShotQueued',c.oneShotQueued,'fillQueued',c.fillQueued,'fillsInPaint',c.fillsInPaint,'fillsOffPaint',c.fillsOffPaint,'fillSlices',c.fillSlices,'cellFills',c.cellFills); }
} finally { if(b) await b.close().catch(()=>{}); srv.kill(); }
