// Preview the pick CHOSEN + DIM skin (the classes only render live in friend-mode's waiting
// window; here we apply the REAL classes to a live CPU picking bar to verify the CSS skin).
import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT='qa-phase19/shots/';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function clickText(page,t){await page.evaluate((t)=>{const el=[...document.querySelectorAll('button')].find(e=>(e.textContent||'').includes(t));el&&el.click();},t);}
async function waitFor(page,pred,l,to=8000){const s=Date.now();while(Date.now()-s<to){if(await page.evaluate(pred))return;await sleep(80);}throw new Error('to '+l);}
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox']});
const page=await b.newPage();await page.setViewport({width:1600,height:900,deviceScaleFactor:1.25});
await page.goto('http://localhost:5340/',{waitUntil:'networkidle2'});await sleep(400);
await page.click('.fr-overlay');await sleep(250);
await clickText(page,'BRUTE');await waitFor(page,()=>!!document.querySelector('.fr-select-confirm'),'cs');await sleep(200);
await clickText(page,'CONFIRM');await waitFor(page,()=>[...document.querySelectorAll('button')].some(x=>/\+ FIGHT/.test(x.textContent)),'st');await sleep(200);
await clickText(page,'+ FIGHT');await waitFor(page,()=>!!document.querySelector('.fr-pickbar'),'pb');await sleep(300);
// Freeze the shot clock by clearing intervals, then apply the real lock classes (THROW chosen).
await page.evaluate(()=>{
  const picks=[...document.querySelectorAll('.fr-pick')];
  picks.forEach((p,i)=>{ if(i===1){p.classList.add('fr-pick-chosen'); const t=document.createElement('span'); t.className='fr-locked-tag'; t.textContent='LOCKED'; p.prepend(t);} else {p.classList.add('fr-pick-dim');} });
});
await sleep(150);
await page.screenshot({path:`${OUT}fight-pick-chosen.png`});
const info=await page.evaluate(()=>({chosen:[...document.querySelectorAll('.fr-pick-chosen .fr-pick-label')].map(e=>e.textContent),dim:[...document.querySelectorAll('.fr-pick-dim .fr-pick-label')].map(e=>e.textContent),lockedTag:!!document.querySelector('.fr-locked-tag')}));
console.log('PICK STATES (applied):',JSON.stringify(info));
await b.close();console.log('DONE');
