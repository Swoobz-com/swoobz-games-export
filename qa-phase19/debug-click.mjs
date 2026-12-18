import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function clickText(page,t){await page.evaluate((t)=>{const el=[...document.querySelectorAll('button')].find(e=>(e.textContent||'').includes(t));el&&el.click();},t);}
async function waitFor(page,pred,l,to=8000){const s=Date.now();while(Date.now()-s<to){if(await page.evaluate(pred))return;await sleep(80);}throw new Error('to '+l);}
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox']});
const page=await b.newPage();
await page.setViewport({width:1400,height:800});
await page.goto('http://localhost:5340/',{waitUntil:'networkidle2'});await sleep(400);
await page.click('.fr-overlay');await sleep(250);
await clickText(page,'BRUTE');await waitFor(page,()=>!!document.querySelector('.fr-select-confirm'),'cs');await sleep(200);
await clickText(page,'CONFIRM');await waitFor(page,()=>[...document.querySelectorAll('button')].some(x=>/\+ FIGHT/.test(x.textContent)),'st');await sleep(200);
await clickText(page,'+ FIGHT');
await waitFor(page,()=>!!document.querySelector('.fr-pickbar'),'pb');
await sleep(300);
const before=await page.evaluate(()=>({picks:document.querySelectorAll('.fr-pick').length,disabled:[...document.querySelectorAll('.fr-pick')].map(p=>p.disabled)}));
console.log('before',JSON.stringify(before));
await page.evaluate(()=>document.querySelectorAll('.fr-pick')[1].click());
for(let i=0;i<12;i++){const s=await page.evaluate(()=>({pb:!!document.querySelector('.fr-pickbar'),chosen:document.querySelectorAll('.fr-pick-chosen').length,dim:document.querySelectorAll('.fr-pick-dim').length}));console.log(i*60,'ms',JSON.stringify(s));await sleep(60);}
await b.close();
