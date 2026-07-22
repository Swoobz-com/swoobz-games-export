// Jesse walk 10: deliberate clean cash-out. Clear 1 section, then click CASH OUT and read the settle. Retry on death.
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
await page.setViewport({width:1180,height:780,deviceScaleFactor:1.5});
const txt=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);return e?(e.innerText||'').replace(/\n+/g,' ').trim():'<<absent>>';},s);
const vis=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);if(!e)return false;const c=getComputedStyle(e);return !e.hidden&&c.display!=='none'&&c.visibility!=='hidden'&&parseFloat(c.opacity)>0.05&&e.offsetParent!==null;},s);
const shot=async(n)=>{await page.screenshot({path:`${OUT}/${n}.png`});};
const TX=[265,372,480,589,696]; const TY=351;

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await (await page.$('#entry-start')).click(); await sleep(900);
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();}); await sleep(700);
async function playAgain(){ await page.evaluate(()=>{const el=[...document.querySelectorAll('button')].find(b=>/play again/i.test(b.innerText));if(el)el.click();}); }

let captured=false;
for(let attempt=0; attempt<15 && !captured; attempt++){
  // start / restart
  for(let i=0;i<30;i++){ if(/start run/i.test(await txt('#btn-action'))) break; await sleep(300);}
  if(!/start run/i.test(await txt('#btn-action'))){ await playAgain(); await sleep(700); for(let i=0;i<30;i++){ if(/start run/i.test(await txt('#btn-action'))) break; await sleep(300);} }
  await (await page.$('#btn-action')).click();
  // wait for my first turn
  let turn=false;
  for(let i=0;i<70;i++){ await sleep(250); if(/tap a glow|your turn/i.test(await txt('#btn-action'))){turn=true;break;} if(await vis('#banner'))break; }
  if(!turn){ continue; }
  // pioneer: tap a fresh tile
  let stepped=false;
  for(const xi of [2,0,4,1,3]){ await page.mouse.click(TX[xi],TY); await sleep(300); const st=await txt('#turn-status'); if(/step|out onto|holds|safe|crossing|dead|gives way|cleared/i.test(st)){stepped=true;break;} }
  // wait to resolve
  await sleep(1600);
  if(await vis('#banner')){ // died
    console.log(`attempt${attempt}: died on first tile, retry. banner=`, (await txt('#banner')).slice(0,60));
    await playAgain(); await sleep(800); continue;
  }
  // did I clear? look for CASH OUT
  let cash=false;
  for(let i=0;i<20;i++){ if(/cash out/i.test(await txt('#btn-action'))){cash=true;break;} if(await vis('#banner'))break; await sleep(250); }
  if(!cash){ console.log(`attempt${attempt}: no cash button after step (mult=${await txt('#mult-val')}), status=${await txt('#turn-status')}`); await sleep(800); continue; }
  const cashLabel=await txt('#btn-action'), multNow=await txt('#mult-val');
  console.log(`\n>>> attempt${attempt} CLEARED 1 section. mult=${multNow} button="${cashLabel}"`);
  await shot('80-before-cashout');
  const balBefore=await txt('#balance');
  // click CASH OUT deliberately once
  await (await page.$('#btn-action')).click();
  await sleep(2000);
  await shot('81-after-cashout-settle');
  const banner=await page.evaluate(()=>document.querySelector('#banner')?.innerText.replace(/\n+/g,' | ')||'<<none>>');
  const balAfter=await txt('#balance');
  console.log('BUTTON SAID:', cashLabel);
  console.log('SETTLE BANNER:', banner);
  console.log('balance before->after:', balBefore, '->', balAfter);
  captured=true;
}
console.log('captured?',captured);
console.log('ERRORS:', errs.length?errs.join(' | '):'NONE');
await b.close();
console.log('DONE10');
