import fs from 'node:fs';import {resolve} from 'node:path';import {execFileSync,execSync,spawn} from 'node:child_process';import vm from 'node:vm';import puppeteer from 'puppeteer-core';
const GAME='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man',OUT=resolve(GAME,'output/verify-s45/r2/astra-evidence'),PORT=5197;
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),log=(...x)=>console.log(...x.map(y=>typeof y==='object'?JSON.stringify(y):y));
const children=[];let browser;
function listening(){return execFileSync('netstat',['-ano'],{encoding:'utf8'}).split(String.fromCharCode(10)).filter(l=>l.includes('LISTENING')&&l.includes(':5197 '));}
function ownedSpawn(...a){const s=spawn(...a);children.push(s);return s;}
try{
 if(listening().length)throw Error('port5197 occupied '+listening().join(';'));
 for(const tool of ['histogram.mjs','_spike-hunt.mjs']){
  const src=fs.readFileSync(resolve(GAME,'tools/s45',tool),'utf8');const begin=src.indexOf('function listeningPids('),end=tool==='histogram.mjs'?src.indexOf('/* ── the in-page pieces'):src.indexOf('function hygieneSelfTest(');
  const api=vm.runInNewContext(src.slice(begin,end)+';({startServer,cmdline,serverCommandOwned})',{execSync,spawn:ownedSpawn,process,resolve,GAME,PORT,sleep,fetch,console});
  const s=await api.startServer();log('REAL HELPER CREATED',tool,s.pid,'actualCmd',api.cmdline(s.pid),'matches',api.serverCommandOwned(api.cmdline(s.pid)));
  const replacement=await api.startServer();log('REAL HELPER RECLAIMED',tool,'old',s.pid,'new',replacement.pid);replacement.kill();await sleep(500);
 }
 const srv=ownedSpawn(process.execPath,[resolve(GAME,'serve.mjs'),String(PORT)],{cwd:GAME,stdio:'ignore'});await sleep(700);
 browser=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:false,args:['--window-size=1616,1020'],defaultViewport:{width:1600,height:900}});
 const page=await browser.newPage();const errors=[],badRequests=[];page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>badRequests.push([r.url(),r.failure()]));
 await page.goto('http://127.0.0.1:5197/boardxl.html?cast=s41&drawn=on&rimfill=on',{waitUntil:'load'});await page.bringToFront();await sleep(5000);
 log('FILL PAGE',await page.evaluate(()=>({ready:window.BOARD_XL_READY,art:window.SwoobahXLPlay&&window.SwoobahXLPlay.__artReady().all,cast:window.SwoobahXLPlay&&window.SwoobahXLPlay.__castS41().ready})),{errors,badRequests});await page.close();
 const p=await browser.newPage();await p.evaluateOnNewDocument(()=>{const old=requestAnimationFrame;window.__rafCalls=0;window.requestAnimationFrame=function(...a){window.__rafCalls++;return old.apply(this,a);};});
 await p.goto('http://127.0.0.1:5197/boardxl.html?cast=s41&drawn=on');await p.bringToFront();await p.waitForFunction('window.BOARD_XL_READY && window.SwoobahXLPlay.__artReady().all && window.SwoobahXLPlay.__castS41().ready',{timeout:60000});await sleep(1000);
 await p.evaluate(()=>{const P=window.SwoobahXLPlay,R=window.SwoobahXLRound;P.__setManual(false);const st=P.roundState();if(st.phase.kind==='runup'||st.phase.kind==='game')R.forfeitRound(st);if(st.phase.kind!=='bet-entry')R.newRound(st);window.pinDrift(0);});
 await sleep(250);const ra=await p.evaluate('window.__rafCalls');await sleep(1000);const rb=await p.evaluate('window.__rafCalls');log('PLAY-GATE 9a exact setup',rb-ra,'requestAnimationFrame calls in1000ms');
 const cache=fs.readFileSync(resolve(GAME,'tools/s45/cache-breakdown.mjs'),'utf8'),readers=cache.slice(cache.indexOf('function readRecords('),cache.indexOf('/* ── one platform'));
 const pure=vm.runInNewContext(readers+';({readRecords,installUseTracker})',{});
 const before=await p.evaluate(pure.readRecords);await p.evaluate(pure.installUseTracker);const after=await p.evaluate(pure.readRecords);
 log('TRACKER INSTALL ENGINE RECORD VALUES UNCHANGED',JSON.stringify(before)===JSON.stringify(after));await p.evaluate('clearInterval(window.__s45UseTracker.timer)');await p.close();await browser.close();browser=null;
 const runApi=vm.runInNewContext(readers+cache.slice(cache.indexOf('async function runPlatform('),cache.indexOf('/* ── the arithmetic'))+';({runPlatform})',{puppeteer,CHROME:'C:/Program Files/Google/Chrome/Application/chrome.exe',PLATFORMS:{desktop:{VW:1600,VH:900,DPR:1,mobile:false}},sleep,PORT,GAME,execSync,PLAY_MS:4000});
 const ca=vm.runInNewContext(cache.slice(cache.indexOf('function recBytes('),cache.indexOf('function selfTest('))+';({displaySizeCheck,tableB,peakPopulation})',{MB:b=>Math.round(b/1048576*1000)/1000});
 const result=await runApi.runPlatform('desktop');fs.writeFileSync(resolve(OUT,'cache-live-raw.json'),JSON.stringify(result));const pk=ca.peakPopulation(result);log('CACHE NORMAL LIVE',{errors:result.errors,beforeMb:pk.before.sixFigureMb,afterMb:pk.after.sixFigureMb,peak:pk.peak.population,underBudget:pk.peak.underBudget,tableB:ca.tableB(result),sizeCheck:ca.displaySizeCheck(result)});
 const cp=ownedSpawn(process.execPath,[resolve(GAME,'_qa-lavabounce.mjs'),'--cast=s41','--control=fill'],{cwd:GAME,env:{...process.env,CAM_PORT:String(PORT)},stdio:['ignore','pipe','pipe']});let text='';cp.stdout.on('data',d=>{text+=d;process.stdout.write(d);});cp.stderr.on('data',d=>{text+=d;process.stdout.write(d);});const code=await new Promise(r=>cp.on('exit',r));log('FILL RETRY EXIT',code);fs.writeFileSync(resolve(OUT,'lava-fill-retry.txt'),text);
 srv.kill();await sleep(300);
}finally{if(browser)await browser.close().catch(()=>{});for(const c of children)c.kill();await sleep(300);log('CLEANUP listeners',listening());}
