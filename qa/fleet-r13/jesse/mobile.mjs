// Jesse mobile-ish check: phone viewport. Entry, idle board, my-turn legibility. Does layout hold?
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='shots'; mkdirSync(OUT,{recursive:true});
const URL='http://localhost:8304';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',
  userDataDir:'C:\\Users\\Erstr\\AppData\\Local\\Temp\\claude-jesse-prof-'+Date.now(),
  args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await b.newPage();
const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
await page.setViewport({width:412,height:892,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const txt=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);return e?(e.innerText||'').replace(/\n+/g,' ').trim():'<<absent>>';},s);
const vis=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);if(!e)return false;const c=getComputedStyle(e);return !e.hidden&&c.display!=='none'&&c.visibility!=='hidden'&&e.offsetParent!==null;},s);
const shot=async(n)=>{await page.screenshot({path:`${OUT}/${n}.png`});console.log('shot',n);};

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await shot('M0-entry-mobile');
// start descent, skip intro
await (await page.$('#entry-start'))?.click(); await sleep(900);
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();}); await sleep(900);
await shot('M1-idle-mobile');
console.log('idle: action=', await txt('#btn-action'), 'balance=', await txt('#balance'), 'mult=', await txt('#mult-val'));
// start run and reach my turn
for(let i=0;i<30;i++){ if(/start run/i.test(await txt('#btn-action'))) break; await sleep(300);}
await (await page.$('#btn-action'))?.click();
let turn=false;
for(let i=0;i<70;i++){ await sleep(280); if(/tap a glow|your turn/i.test(await txt('#btn-action'))){turn=true;break;} if(await vis('#banner'))break; }
await shot('M2-myturn-mobile');
console.log('my turn?', turn, 'action=', await txt('#btn-action'), 'mult=', await txt('#mult-val'), 'next=', await txt('#mult-next'));
// check whether rail (runners/chat) is visible or collapsed on mobile
console.log('rail visible?', await vis('#rail'), ' hud-mult visible?', await vis('#hud-mult'), ' timer visible?', await vis('#hud-timer'));
// WTA on mobile
await page.evaluate(()=>document.querySelector('#mode-wta')?.click()); await sleep(1000);
await shot('M3-wta-mobile');
console.log('ERRORS:', errs.length?errs.join(' | '):'NONE');
await b.close();
console.log('DONEMOBILE');
