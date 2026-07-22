// Jesse walk 8: build mult across sections, then CASH OUT, capture the visible settle. Uses visible-banner check.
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
const bannerUp=async()=> (await vis('#banner'));

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await (await page.$('#entry-start')).click(); await sleep(900);
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();}); await sleep(700);
for(let i=0;i<30;i++){ if(/start run/i.test(await txt('#btn-action'))) break; await sleep(400); }
await (await page.$('#btn-action')).click();
console.log('START RUN clicked');

const CASH_AFTER=3; // cash out after clearing this many sections
let done=false;
for(let sec=0; sec<9 && !done; sec++){
  // wait my turn / bank / end(visible banner)
  let phase='';
  for(let i=0;i<70;i++){ await sleep(280); const a=await txt('#btn-action'); if(/tap a glow|your turn/i.test(a)){phase='turn';break;} if(/cash out/i.test(a)){phase='cash';break;} if(await bannerUp()){phase='end';break;} }
  if(phase==='end'){ console.log('sec',sec,'VISIBLE banner up (run ended during NPC/settle)'); break; }
  if(phase===''){ console.log('sec',sec,'timeout'); break; }
  const mult=await txt('#mult-val'), action=await txt('#btn-action'), next=await txt('#mult-next');
  console.log(`SEC ${sec}: mult=${mult} action="${action}" next="${next}"`);
  await shot(`60-sec${sec}`);
  if(phase==='cash'){
    if(sec>=CASH_AFTER){ console.log('>>> CASH OUT now:',action); await (await page.$('#btn-action')).click(); await sleep(1800); await shot('61-cashed'); done=true; break; }
    // else keep descending: the cash button is up but we choose to go deeper — need to tap a tile to pioneer next section
  }
  // pioneer: tap tiles until status shows movement
  for(const xi of [0,2,4,1,3]){ await page.mouse.click(TX[xi],TY); await sleep(320); const st=await txt('#turn-status'); if(/step|out onto|holds|safe|crossing|sprung|caught|dead|cleared/i.test(st)){ console.log(`  tapped idx${xi} status="${st}"`); break; } }
  await sleep(1700);
  const s2=await txt('#turn-status'), b2=await txt('#mult-val'), act2=await txt('#btn-action');
  console.log(`  -> mult=${b2} status="${s2}" action="${act2}"`);
  await shot(`60-sec${sec}-after`);
  if(await bannerUp()){ // died or ended
    const bn=await page.evaluate(()=>document.querySelector('#banner')?.innerText.replace(/\n+/g,' | ')||'');
    console.log('*** BANNER visible after tap (likely DEATH):', bn.slice(0,140));
    await shot('62-death'); done=true; break;
  }
}
await sleep(400); await shot('63-final');
console.log('banner visible?', await bannerUp());
console.log('FINAL banner:', await page.evaluate(()=>document.querySelector('#banner')?.innerText.replace(/\n+/g,' | ')||'<<none>>'));
console.log('FINAL balance:', await txt('#balance'), 'mult:', await txt('#mult-val'));
console.log('ERRORS:', errs.length?errs.join(' | '):'NONE');
await b.close();
console.log('DONE8');
