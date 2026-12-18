import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function clickText(page,t){await page.evaluate((t)=>{const el=[...document.querySelectorAll('button')].find(e=>(e.textContent||'').includes(t));el&&el.click();},t);}
async function waitFor(page,pred,l,to=8000){const s=Date.now();while(Date.now()-s<to){if(await page.evaluate(pred))return;await sleep(80);}throw new Error('to '+l);}
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox']});
const page=await b.newPage();await page.setViewport({width:1400,height:800});
await page.goto('http://localhost:5340/',{waitUntil:'networkidle2'});await sleep(400);
await page.click('.fr-overlay');await sleep(250);
await clickText(page,'BRUTE');await waitFor(page,()=>!!document.querySelector('.fr-select-confirm'),'cs');await sleep(200);
await clickText(page,'CONFIRM');await waitFor(page,()=>[...document.querySelectorAll('button')].some(x=>/\+ FIGHT/.test(x.textContent)),'st');await sleep(200);
await clickText(page,'+ FIGHT');await waitFor(page,()=>!!document.querySelector('.fr-pickbar'),'pb');await sleep(300);
// install observer that records any appearance of fr-pick-chosen
await page.evaluate(()=>{window.__seen=[];const o=new MutationObserver(()=>{if(document.querySelector('.fr-pick-chosen'))window.__seen.push('chosen@'+performance.now().toFixed(0));});o.observe(document.body,{subtree:true,attributes:true,childList:true,attributeFilter:['class']});
  window.__pre=performance.now();document.querySelectorAll('.fr-pick')[1].click();});
await sleep(1500);
const seen=await page.evaluate(()=>({seen:window.__seen.slice(0,5),count:window.__seen.length}));
console.log('observed:',JSON.stringify(seen));
await b.close();
