// Jesse walk 4: reach MY TURN, dump tile DOM, tap a pioneer tile, cross sections, watch mult, find cash-out.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='shots'; mkdirSync(OUT,{recursive:true});
const URL='http://localhost:8304';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const errors=[],reqfails=[];
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',
  userDataDir:'C:\\Users\\Erstr\\AppData\\Local\\Temp\\claude-jesse-prof-'+Date.now(),
  args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await b.newPage();
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
page.on('pageerror',e=>errors.push('PAGEERROR '+e.message));
page.on('requestfailed',r=>reqfails.push(r.url()+' :: '+(r.failure()&&r.failure().errorText)));
await page.setViewport({width:1180,height:780,deviceScaleFactor:1.5});
const txt=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);return e?(e.innerText||'').replace(/\n+/g,' | ').trim():'<<absent>>';},s);
const shot=async(n)=>{await page.screenshot({path:`${OUT}/${n}.png`});console.log('shot',n);};
const hud=async(t)=>console.log(`[${t}] bal=${await txt('#balance')} MULT=${await txt('#mult-val')} next="${await txt('#mult-next')}" status="${await txt('#turn-status')}" action="${await txt('#btn-action')}"`);

// find glowing tiles: elements whose text contains 'pioneer' label OR tiles marked glow/live. We locate by scanning.
async function dumpTiles(tag){
  const info=await page.evaluate(()=>{
    // scan for tile-like nodes: has a per-tile label 'pioneer'/'follow' near it OR class with tile/hatch/chest/hex
    const all=[...document.querySelectorAll('*')].filter(el=>/tile|hatch|chest|hex|cell|plank/i.test(el.className||''));
    const uniq=all.filter(el=>el.offsetParent!==null).slice(0,40);
    return uniq.map(el=>{const r=el.getBoundingClientRect();return el.tagName+'.'+el.className+' t="'+(el.innerText||'').replace(/\n/g,' ').trim().slice(0,26)+'" glow='+(/glow|live|pioneer|active|hot/i.test(el.className)?'Y':'n')+' xy='+Math.round(r.x+r.width/2)+','+Math.round(r.y+r.height/2);});
  });
  console.log(`--- TILES [${tag}] (${info.length}) ---\n`+info.join('\n'));
  return info;
}
// tap the center of a glowing/pioneer tile by clicking at page coords
async function tapPioneer(){
  const target=await page.evaluate(()=>{
    const cands=[...document.querySelectorAll('*')].filter(el=>/tile|hatch|chest|hex|plank/i.test(el.className||'') && el.offsetParent!==null && /glow|live|pioneer|active|hot|can/i.test(el.className||''));
    let list=cands;
    if(!list.length){ // fallback: clickable tiles that are not trap/done, pick one showing a multiplier
      list=[...document.querySelectorAll('*')].filter(el=>/tile|hatch|chest|plank/i.test(el.className||'') && el.offsetParent!==null && /x\d|×\d/i.test(el.innerText||'') && !/trap|done|spent|✗/i.test((el.className+el.innerText)));
    }
    if(!list.length) return null;
    const el=list[0]; const r=el.getBoundingClientRect();
    return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),cls:el.className,t:(el.innerText||'').trim().slice(0,20)};
  });
  if(!target){console.log('no pioneer tile found');return false;}
  console.log('tapping tile',JSON.stringify(target));
  await page.mouse.click(target.x,target.y);
  return true;
}

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await (await page.$('#entry-start')).click(); await sleep(900);
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();}); await sleep(900);
await (await page.$('#btn-action')).click(); // START RUN
console.log('run started, waiting for my turn...');

// poll until it's my turn (action mentions glowing tile), up to 20s
for(let i=0;i<40;i++){ await sleep(600); const a=await txt('#btn-action'); if(/glow|your turn|tap/i.test(a+await txt('#turn-status'))) break; }
await hud('my-turn');
await shot('30-my-turn');
await dumpTiles('my-turn');

// play up to 8 decisions; pioneer when possible, screenshot each, detect death/cashout
for(let step=0;step<10;step++){
  await hud('pre'+step);
  const ok=await tapPioneer();
  await sleep(1400);
  await shot('31-after'+step);
  await hud('post'+step);
  const status=await txt('#turn-status'), banner=await txt('#banner'), action=await txt('#btn-action');
  console.log(`step${step} action="${action}"`);
  if(/banked|play again|new deepest|you (banked|lost|died)/i.test(banner)){console.log('RUN ENDED banner:',banner);break;}
  if(/dead|caught|lost|trap sprung|busted/i.test(status)){console.log('DIED status:',status);}
  // if a BANK / CASH OUT affordance appears, note it
  if(/bank|cash out|secure|leave/i.test(action)){console.log('*** CASH-OUT affordance:',action,'*** — will bank after step',step); if(step>=3){await (await page.$('#btn-action')).click(); await sleep(1400); await shot('32-banked'); console.log('banked. banner:',await txt('#banner')); break;}}
  // wait through NPC turns until my next turn or end
  for(let j=0;j<30;j++){ await sleep(500); const a=await txt('#btn-action'),bn=await txt('#banner'); if(/glow|your turn|tap|bank|cash/i.test(a)||/banked|play again/i.test(bn)) break; }
}
await shot('33-final');
console.log('FINAL banner:', await page.evaluate(()=>document.querySelector('#banner')?.innerText||'<<none>>'));
await hud('final');
await b.close();
console.log('=== REQFAILS:', reqfails.length?reqfails.join(' | '):'NONE');
console.log('=== ERRORS:', errors.length?errors.join(' | '):'NONE');
console.log('DONE4');
