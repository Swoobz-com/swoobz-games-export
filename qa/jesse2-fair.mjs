import puppeteer from 'puppeteer-core';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='frames-jesse2'; let n=210;
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage();
await page.setViewport({width:1280,height:840,deviceScaleFactor:1.5});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,800)); await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,400));
const fairState=async(tag)=>{ const s=await page.evaluate(()=>{const e=document.getElementById('fair-modal');return {hidden:e?e.hidden:'noel',seedHash:document.getElementById('seed-hash')?.textContent||''};}); console.log(tag, JSON.stringify(s)); return s; };
async function click(sel){const h=await page.$(sel);const b=h&&await h.boundingBox();if(b){await page.mouse.click(b.x+b.width/2,b.y+b.height/2);return b;}return null;}
// try 1: click rail (i) directly via JS before any run
await fairState('before-run seedhash');
const bb=await page.evaluate(()=>{const b=document.getElementById('rail-fair-info'); if(!b)return 'no button'; const r=b.getBoundingClientRect(); return {w:r.width,h:r.height,top:r.top,left:r.left};});
console.log('rail-fair-info rect:', JSON.stringify(bb));
await page.evaluate(()=>document.getElementById('rail-fair-info')?.click());
await new Promise(r=>setTimeout(r,400));
let s=await fairState('after JS click (pre-run)');
if(!s.hidden){ const b=await (await page.$('#fair-modal .modal')).boundingBox(); await page.screenshot({path:`${OUT}/${n++}-cp-fair-prerun.png`,clip:{x:b.x-6,y:b.y-6,width:b.width+12,height:b.height+12}});
  const body=await page.evaluate(()=>(document.querySelector('#fair-modal .modal')?.innerText||'').trim()); console.log('--- FAIR BODY (pre-run) ---\n'+body); }
await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,300));
// try 2: start a run (creates a seed), then open via rail (i)
await click('#btn-action'); await new Promise(r=>setTimeout(r,1200));
await fairState('after start seedhash');
await page.evaluate(()=>document.getElementById('rail-fair-info')?.click());
await new Promise(r=>setTimeout(r,400));
s=await fairState('after JS click (in-run)');
if(!s.hidden){ const b=await (await page.$('#fair-modal .modal')).boundingBox(); await page.screenshot({path:`${OUT}/${n++}-cp-fair-inrun.png`,clip:{x:b.x-6,y:b.y-6,width:b.width+12,height:b.height+12}});
  const body=await page.evaluate(()=>(document.querySelector('#fair-modal .modal')?.innerText||'').trim()); console.log('--- FAIR BODY (in-run) ---\n'+body); }
await browser.close();
