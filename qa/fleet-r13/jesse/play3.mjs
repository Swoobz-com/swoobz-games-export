// Jesse walk 3: skip intro -> idle -> START RUN -> inspect board -> click hatches -> watch mult/traps -> cash out.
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
const hud=async(tag)=>{console.log(`[${tag}] bal=${await txt('#balance')} mult=${await txt('#mult-val')} multNext=${await txt('#mult-next')} timer=${await txt('#timer-val')}/${await txt('#timer-label')} status="${await txt('#turn-status')}" action="${await txt('#btn-action')}"`);};

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await (await page.$('#entry-start')).click();      // START DESCENT
await sleep(900);
// skip intro
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();});
await sleep(900);
await shot('20-idle-board');
await hud('idle');

// Dump the maze board structure the player sees
console.log('=== MAZE (idle) children ===');
console.log(await page.evaluate(()=>{const m=document.querySelector('#maze');if(!m)return'<<no maze>>';
  return 'childCount='+m.children.length+'\n'+[...m.children].slice(0,30).map((c,i)=>i+':'+c.tagName+'.'+c.className+' t="'+(c.innerText||'').trim().slice(0,24)+'"').join('\n');}));

// START RUN
await (await page.$('#btn-action')).click();
await sleep(1200);
await shot('21-run-started');
await hud('run-start');
console.log('turn-status now:', await txt('#turn-status'));
console.log('=== MAZE (active) tiles ===');
console.log(await page.evaluate(()=>{const m=document.querySelector('#maze');if(!m)return'<<no maze>>';
  const tiles=[...m.querySelectorAll('button,[role=button],.tile,.hatch,.cell')];
  return 'clickable='+tiles.length+'\n'+tiles.slice(0,20).map((c,i)=>i+':'+c.tagName+'.'+c.className+' aria="'+(c.getAttribute('aria-label')||'')+'" t="'+(c.innerText||'').trim().slice(0,20)+'"').join('\n');}));

// Try clicking tiles one at a time, checking mult after each, until we survive a couple then cash out.
for (let step=0; step<6; step++){
  const clicked=await page.evaluate(()=>{
    const m=document.querySelector('#maze'); if(!m) return 'nomaze';
    const tiles=[...m.querySelectorAll('button:not([disabled]),[role=button]')].filter(t=>t.offsetParent!==null && !t.className.includes('done') && !t.className.includes('spent'));
    if(!tiles.length) return 'notiles';
    // click a middle one
    tiles[Math.floor(tiles.length/2)].click();
    return 'clicked '+tiles[Math.floor(tiles.length/2)].className;
  });
  await sleep(1100);
  console.log(`step${step}: ${clicked}`);
  await hud('step'+step);
  await shot('22-step'+step);
  const st=await txt('#turn-status'); const banner=await txt('#banner');
  if (/lost|dead|trap|caught|busted/i.test(st+banner)) { console.log('DIED at step',step,'status=',st,'banner=',banner); break; }
}
// try cash out via action button if it now says cash out
console.log('action label before cashout:', await txt('#btn-action'));
await (await page.$('#btn-action'))?.click();
await sleep(1200);
await shot('23-after-cashout');
await hud('after-action');
console.log('banner:', await txt('#banner'));
console.log('full banner block:', await page.evaluate(()=>document.querySelector('#banner')?.innerText||'<<none>>'));

await b.close();
console.log('=== REQFAILS:', reqfails.length?reqfails.join(' | '):'NONE');
console.log('=== ERRORS:', errors.length?errors.join(' | '):'NONE');
console.log('DONE3');
