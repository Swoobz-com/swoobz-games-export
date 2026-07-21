import puppeteer from 'puppeteer-core';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='frames-jesse2'; let n=200;
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage();
await page.setViewport({width:1280,height:840,deviceScaleFactor:1.5});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,800)); await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,400));
async function click(sel){const h=await page.$(sel);const b=h&&await h.boundingBox();if(b){await page.mouse.click(b.x+b.width/2,b.y+b.height/2);return true;}return false;}
const shot=async(t,clip)=>{await page.screenshot({path:`${OUT}/${n++}-cp-${t}.png`,...(clip?{clip}:{})});};

// --- fairness (i) modal via rail info button ---
const openedFair=await click('#rail-fair-info');
await new Promise(r=>setTimeout(r,400));
const fairVisible=await page.evaluate(()=>{const e=document.getElementById('fair-modal');return e&&!e.hidden;});
let fairContent=null;
if(fairVisible){ const b=await (await page.$('#fair-modal .modal')).boundingBox(); await shot('fair-modal',{x:b.x-6,y:b.y-6,width:b.width+12,height:b.height+12});
  fairContent=await page.evaluate(()=>({title:document.getElementById('fair-title')?.textContent||'',body:(document.querySelector('#fair-modal .modal')?.innerText||'').replace(/\s+\n/g,'\n').trim()})); }
await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,300));

// --- cockpit: bet controls ---
const betRead=()=>page.evaluate(()=>({bet:document.getElementById('bet-val')?.textContent||'',balance:document.getElementById('balance')?.textContent||''}));
const b0=await betRead();
await click('#bet-plus'); await new Promise(r=>setTimeout(r,150)); const bPlus=await betRead();
await click('#bet-minus'); await new Promise(r=>setTimeout(r,150)); const bMinus=await betRead();
// preset chips
await page.evaluate(()=>{document.querySelector('[data-bet="500"]')?.click();}); await new Promise(r=>setTimeout(r,150)); const b5=await betRead();
await page.evaluate(()=>{document.querySelector('[data-bet="max"]')?.click();}); await new Promise(r=>setTimeout(r,150)); const bMax=await betRead();
await shot('bet-max');
// reset to 1
await page.evaluate(()=>{document.querySelector('[data-bet="100"]')?.click();}); await new Promise(r=>setTimeout(r,150));

// --- sound toggle ---
const s0=await page.evaluate(()=>document.getElementById('btn-sound')?.getAttribute('aria-pressed'));
await click('#btn-sound'); await new Promise(r=>setTimeout(r,150));
const s1=await page.evaluate(()=>document.getElementById('btn-sound')?.getAttribute('aria-pressed'));

// --- help reopen via ? ---
await click('#btn-help'); await new Promise(r=>setTimeout(r,300));
const helpReopened=await page.evaluate(()=>{const e=document.getElementById('help-modal');return e&&!e.hidden;});

console.log(JSON.stringify({openedFair,fairVisible,fairTitle:fairContent&&fairContent.title,
  betSteps:{start:b0,plus:bPlus,minus:bMinus,preset5:b5,max:bMax},
  sound:{before:s0,after:s1}, helpReopened},null,1));
if(fairContent) console.log('\n--- FAIR MODAL BODY ---\n'+fairContent.body);
await browser.close();
