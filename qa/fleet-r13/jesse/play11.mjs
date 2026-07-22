// Jesse walk 11: CRUX. Clear >=1 section, then at the NEXT section's LIVE turn (tiles live, not shuffling),
// click CASH OUT and see whether it banks the accumulated multiplier or returns ±0.00 ("no tile chosen").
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
await page.setViewport({width:1180,height:780,deviceScaleFactor:1.5});
const txt=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);return e?(e.innerText||'').replace(/\n+/g,' ').trim():'<<absent>>';},s);
const vis=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);if(!e)return false;const c=getComputedStyle(e);return !e.hidden&&c.display!=='none'&&c.visibility!=='hidden'&&parseFloat(c.opacity)>0.05&&e.offsetParent!==null;},s);
const shot=async(n)=>{await page.screenshot({path:`${OUT}/${n}.png`});};
const TX=[265,372,480,589,696]; const TY=351;
const playAgain=async()=>page.evaluate(()=>{const el=[...document.querySelectorAll('button')].find(b=>/play again/i.test(b.innerText));if(el)el.click();});

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await (await page.$('#entry-start')).click(); await sleep(900);
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();}); await sleep(700);

let done=false;
for(let attempt=0; attempt<15 && !done; attempt++){
  for(let i=0;i<30;i++){ if(/start run/i.test(await txt('#btn-action'))) break; await sleep(300);}
  if(!/start run/i.test(await txt('#btn-action'))){ await playAgain(); await sleep(700); continue; }
  await (await page.$('#btn-action')).click();
  // clear exactly one section
  let turn=false; for(let i=0;i<70;i++){ await sleep(250); if(/tap a glow|your turn/i.test(await txt('#btn-action'))){turn=true;break;} if(await vis('#banner'))break; }
  if(!turn) continue;
  for(const xi of [2,0,4,1,3]){ await page.mouse.click(TX[xi],TY); await sleep(300); if(/step|holds|safe|dead|gives way|cleared/i.test(await txt('#turn-status')))break; }
  await sleep(1600);
  if(await vis('#banner')){ await playAgain(); await sleep(800); continue; } // died -> retry
  const mult1=await txt('#mult-val');
  if(!/cash out/i.test(await txt('#btn-action'))){ await sleep(800); await playAgain(); await sleep(800); continue; }
  console.log(`attempt${attempt}: cleared 1 section, mult=${mult1}. Now waiting for NEXT section LIVE turn...`);
  // wait for the NEXT section's live turn: status becomes YOUR TURN AND bottom NOT 'shuffling' AND cash button present
  let ready=false;
  for(let i=0;i<80;i++){ await sleep(200);
    const status=await txt('#turn-status'); const action=await txt('#btn-action');
    const shuffling=/shuffl/i.test(status+action);
    if(/your turn|pioneer or follow/i.test(status) && /cash out/i.test(action) && !shuffling){ ready=true; break; }
    if(await vis('#banner'))break;
  }
  if(!ready){ console.log('   could not reach a clean live turn with cash button; retry'); await sleep(600); if(await vis('#banner'))await playAgain(); continue; }
  const statusLive=await txt('#turn-status'), cashBtn=await txt('#btn-action'), multLive=await txt('#mult-val');
  console.log(`   LIVE TURN reached: status="${statusLive}" button="${cashBtn}" mult=${multLive}`);
  await shot('90-live-turn-before-cash');
  const balBefore=await txt('#balance');
  // click CASH OUT during the live turn
  await (await page.$('#btn-action')).click();
  await sleep(2000);
  await shot('91-live-cash-settle');
  const banner=await page.evaluate(()=>document.querySelector('#banner')?.innerText.replace(/\n+/g,' | ')||'<<none>>');
  console.log('   BUTTON SAID:', cashBtn);
  console.log('   SETTLE BANNER:', banner);
  console.log('   balance:', balBefore, '->', await txt('#balance'));
  done=true;
}
console.log('done?',done);
await b.close();
console.log('DONE11');
