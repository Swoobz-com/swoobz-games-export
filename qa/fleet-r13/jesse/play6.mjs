// Jesse walk 6: canvas is the board. Tap tile coords, watch mult rise / death, find cash-out.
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
const shot=async(n)=>{await page.screenshot({path:`${OUT}/${n}.png`});};
const hud=async(t)=>console.log(`[${t}] bal=${await txt('#balance')} MULT=${await txt('#mult-val')} next="${await txt('#mult-next')}" traps? status="${await txt('#turn-status')}" action="${await txt('#btn-action')}"`);
// wait until my turn (tap hint) or run end
async function waitMyTurnOrEnd(maxMs=22000){const t0=Date.now();while(Date.now()-t0<maxMs){await sleep(400);const a=await txt('#btn-action');const bn=await txt('#banner');if(/glow|tap|bank|cash|descend|next section|bank/i.test(a))return 'turn';if(/banked|play again|new deepest|you lost|you died/i.test(bn))return 'end';}return 'timeout';}
// tile x centers (CSS px) for a 5-wide row, y row center
const TX=[265,372,480,589,696]; const TY=351;

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await (await page.$('#entry-start')).click(); await sleep(900);
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();}); await sleep(900);
await (await page.$('#btn-action')).click();

let ended=false;
for(let sec=0; sec<9 && !ended; sec++){
  const st=await waitMyTurnOrEnd();
  if(st==='end'){ended=true;break;}
  if(st==='timeout'){console.log('timeout waiting turn at sec',sec);break;}
  await hud('sec'+sec+'-myturn'); await shot(`40-sec${sec}-myturn`);
  const action=await txt('#btn-action');
  // if a bank/cash affordance is the primary action AND we have a multiplier >1, BANK after a few sections
  const mult=parseFloat((await txt('#mult-val')).replace(/[^0-9.]/g,''))||1;
  if(/bank|cash|secure/i.test(action) && sec>=2){ console.log('BANKING via action:',action); await (await page.$('#btn-action')).click(); await sleep(1600); await shot('41-banked'); ended=true; break; }
  // otherwise pioneer: tap a tile. Alternate positions to avoid always same.
  const pick=TX[(sec)%TX.length];
  console.log(`tapping tile @${pick},${TY}`);
  await page.mouse.click(pick,TY);
  await sleep(1500);
  await hud('sec'+sec+'-after'); await shot(`40-sec${sec}-after`);
  const status=await txt('#turn-status'), banner=await txt('#banner');
  if(/dead|caught|trap sprung|you lost|busted/i.test(status)){console.log('*** DIED at sec',sec,'status=',status);}
  if(/banked|play again|new deepest|you lost/i.test(banner)){console.log('RUN ENDED banner:',banner.slice(0,120));ended=true;break;}
}
await shot('42-final');
console.log('FINAL banner:', await page.evaluate(()=>document.querySelector('#banner')?.innerText.replace(/\n+/g,' | ')||'<<none>>'));
await hud('final');
console.log('ERRORS:', errs.length?errs.join(' | '):'NONE');
await b.close();
console.log('DONE6');
