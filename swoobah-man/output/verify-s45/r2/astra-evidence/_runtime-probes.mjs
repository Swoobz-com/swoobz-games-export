import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import puppeteer from 'puppeteer-core';
const GAME='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const OUT=resolve(GAME,'output/verify-s45/r2/astra-evidence'),PORT=5197;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const md5=b=>createHash('md5').update(b).digest('hex');
const children=new Set();let browser;
const lines=[];const log=(...s)=>{const t=s.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ');lines.push(t);console.log(t);};
function pids(){return [...new Set(execFileSync('netstat',['-ano'],{encoding:'utf8'}).split(/\r?\n/).filter(l=>/LISTENING/.test(l)&&new RegExp(':'+PORT+'\s').test(l)).map(l=>Number(l.trim().split(/\s+/).pop())))];}
function cmd(pid){return execFileSync('powershell',['-NoProfile','-Command',`(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine`],{encoding:'utf8'}).trim();}
async function server(){const held=pids();if(held.length)throw Error('5197 occupied '+JSON.stringify(held.map(p=>[p,cmd(p)])));const s=spawn(process.execPath,[resolve(GAME,'serve.mjs'),String(PORT)],{cwd:GAME,stdio:['ignore','pipe','pipe']});children.add(s);s.stdout.on('data',d=>process.stdout.write(d));s.stderr.on('data',d=>process.stderr.write(d));for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/boardxl.html`)).ok)return s;}catch{}await sleep(100);}throw Error('server did not start');}
async function stop(s){if(!s)return;s.kill();await sleep(500);log('STOP',s.pid,'aliveListeners',pids());}
async function run(file,args=[],env={}){const f=resolve(GAME,file);log('COMMAND',process.execPath,f,...args);const c=spawn(process.execPath,[f,...args],{cwd:GAME,env:{...process.env,PORT_XL:String(PORT),CAM_PORT:String(PORT),...env},stdio:['ignore','pipe','pipe']});children.add(c);let text='';for(const stream of [c.stdout,c.stderr])stream.on('data',d=>{text+=d;process.stdout.write(d);});const timer=setTimeout(()=>c.kill(),150000);const code=await new Promise((res,rej)=>{c.on('exit',res);c.on('error',rej);});clearTimeout(timer);writeFileSync(resolve(OUT,`${file.split('/').pop().replace('.mjs','')}-${args.join('_').replace(/[^\w-]/g,'')||'normal'}.txt`),text);log('EXIT',file,JSON.stringify(args),code);return {code,text};}
try{
 let s=await server();
 for(const f of ['histogram.mjs','_spike-hunt.mjs']){
  const src=readFileSync(resolve(GAME,'tools/s45',f),'utf8');const a=src.indexOf('function normalisePathText('),b=src.indexOf('async function startServer()',a);
  const api=vm.runInNewContext(src.slice(a,b)+';({serverCommandOwned})',{resolve,GAME,PORT});const actual=cmd(s.pid);
  log('OWNERSHIP',f,{pid:s.pid,actual,actualMatch:api.serverCommandOwned(actual),mixedSlashCase:api.serverCommandOwned(actual.split('/').join(String.fromCharCode(92)).toUpperCase()),foreign:api.serverCommandOwned(`node "C:/tmp/another-project/swoobah-man/serve.mjs" ${PORT}`),wrongPort:api.serverCommandOwned(actual.replace(String(PORT),'5198'))});
 }
 await run('tools/s41/_probe-s41.mjs',['dump','s38','astra-tools-r2']);
 const fresh=readFileSync(resolve(GAME,'output/live-s41/px-astra-tools-r2.bin')),law=readFileSync(resolve(GAME,'output/live-s41/px-HEAD.bin'));
 copyFileSync(resolve(GAME,'output/live-s41/px-astra-tools-r2.bin'),resolve(OUT,'s38-pinned.bin'));
 log('S38 PIXELS',{freshMd5:md5(fresh),baselineMd5:md5(law),identical:fresh.equals(law),bytes:fresh.length});
 for(const args of [['--cast=s41'],['--cast=s41','--control'],['--control'],['--cast=s41','--control=flat'],['--cast=s41','--control=fill']])await run('_qa-lavabounce.mjs',args);
 browser=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:false,args:['--window-size=1616,1020','--force-color-profile=srgb'],defaultViewport:{width:1600,height:900,deviceScaleFactor:1}});
 for(const baseline of [false,true]){
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(baseline){const html=execFileSync('git',['-C',GAME,'show','HEAD:swoobah-man/boardxl.html'],{encoding:'utf8'});await page.setRequestInterception(true);page.on('request',req=>req.url().includes('/boardxl.html')?req.respond({status:200,contentType:'text/html',body:html}):req.continue());}
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41`);await page.bringToFront();
  await page.waitForFunction('window.BOARD_XL_READY && window.SwoobahXLPlay.__artReady().all && window.SwoobahXLPlay.__castS41().ready',{timeout:60000});
  await sleep(500);
  await page.evaluate(()=>{const P=window.SwoobahXLPlay,old=P.update;window.__astraThrow={calls:0,thrown:0,resumed:0,clockBefore:P.__play().clockMs,clockAfter:null};P.update=function(...a){const t=window.__astraThrow;t.calls++;if(!t.thrown){t.thrown++;throw Error('ASTRA_THROW_ONCE');}const ret=old.apply(this,a);t.resumed++;t.clockAfter=P.__play().clockMs;return ret;};});
  await sleep(600);
  const r=await page.evaluate(()=>({probe:window.__astraThrow,visible:document.visibilityState}));
  log('THROW-ONCE',baseline?'HEAD negative control':'WORKING',{...r,errors});
  if(!baseline)await page.screenshot({path:resolve(OUT,'headed-after-throw.png')});
  await page.close();
 }
 await browser.close();browser=null;await stop(s);
 await run('tools/s45/_probe-ticks.mjs',['s41',String(PORT)]);
 log('FINAL LISTENERS',pids());
}finally{if(browser)await browser.close().catch(()=>{});for(const c of children){if(c.exitCode===null)c.kill();}await sleep(500);writeFileSync(resolve(OUT,'runtime-probes.txt'),lines.join('\n')+'\n');log('CLEANUP listeners',pids());}
