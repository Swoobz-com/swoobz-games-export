// Jesse walk 9: capture a WINNING cash-out settle + the multiplier climbing. Retry through PLAY AGAIN on death.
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

async function startRun(){ for(let i=0;i<30;i++){ const a=await txt('#btn-action'); if(/start run|play again/i.test(a)) break; await sleep(400);}
  // click START RUN or PLAY AGAIN (banner)
  if(await vis('#banner')){ await (await page.$('#btn-again'))?.click().catch(()=>{}); await page.evaluate(()=>{const el=[...document.querySelectorAll('button')].find(b=>/play again/i.test(b.innerText));if(el)el.click();}); await sleep(700);}
  for(let i=0;i<30;i++){ if(/start run/i.test(await txt('#btn-action'))) break; await sleep(300);}
  await (await page.$('#btn-action')).click(); }

let cashed=false, deepReached=0;
for(let attempt=0; attempt<12 && !cashed; attempt++){
  await startRun();
  let sectionsCleared=0;
  for(let sec=0; sec<9; sec++){
    let phase='';
    for(let i=0;i<70;i++){ await sleep(260); const a=await txt('#btn-action'); if(/tap a glow|your turn/i.test(a)){phase='turn';break;} if(/cash out/i.test(a)){phase='cash';break;} if(await vis('#banner')){phase='end';break;} }
    if(phase==='end'){ break; }
    if(phase===''){ break; }
    if(phase==='cash'){
      const action=await txt('#btn-action'), mult=await txt('#mult-val');
      console.log(`attempt${attempt} sec${sec}: CASH available "${action}" mult=${mult} cleared=${sectionsCleared}`);
      await shot(`70-a${attempt}-cash-avail-s${sec}`);
      // descend once more if shallow to see mult climb, else cash
      if(sectionsCleared>=2){ console.log('>>> CASHING OUT:',action); await (await page.$('#btn-action')).click(); await sleep(1900); await shot('71-WIN-settle'); cashed=true; break; }
    }
    // pioneer deeper
    let moved=false;
    for(const xi of [2,0,4,1,3]){ await page.mouse.click(TX[xi],TY); await sleep(300); const st=await txt('#turn-status'); if(/step|out onto|holds|safe|crossing|sprung|caught|dead|cleared|gives way/i.test(st)){moved=true;break;} }
    await sleep(1700);
    if(await vis('#banner')){ break; } // died
    const cleared=await txt('#turn-status');
    if(/cleared|next/i.test(cleared)){ sectionsCleared++; deepReached=Math.max(deepReached,sectionsCleared); console.log(`attempt${attempt} sec${sec} cleared -> mult=${await txt('#mult-val')} (total cleared ${sectionsCleared})`); await shot(`72-a${attempt}-cleared-s${sec}`);}
  }
}
console.log('cashed?',cashed,'deepestCleared',deepReached);
console.log('FINAL banner:', await page.evaluate(()=>document.querySelector('#banner')?.innerText.replace(/\n+/g,' | ')||'<<none>>'));
console.log('FINAL balance:', await txt('#balance'));
console.log('ERRORS:', errs.length?errs.join(' | '):'NONE');
await b.close();
console.log('DONE9');
