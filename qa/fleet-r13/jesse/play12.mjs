// Jesse walk 12: WINNER TAKES ALL lobby, Fairness modal, Help modal, sound toggle. Dump text + screenshots.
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
await page.setViewport({width:1180,height:780,deviceScaleFactor:1.5});
const txt=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);return e?(e.innerText||'').replace(/\n+/g,' | ').trim():'<<absent>>';},s);
const full=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);return e?e.innerText:'<<absent>>';},s);
const vis=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);if(!e)return false;const c=getComputedStyle(e);return !e.hidden&&c.display!=='none'&&c.visibility!=='hidden'&&e.offsetParent!==null;},s);
const shot=async(n)=>{await page.screenshot({path:`${OUT}/${n}.png`});console.log('shot',n);};

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
// skip entry+intro to reach idle game (single Escape before confirm per driver contract)
await page.keyboard.press('Escape'); await sleep(900);
await shot('A0-idle');
console.log('mode-solo active?', await page.evaluate(()=>document.querySelector('#mode-solo')?.classList.contains('is-active')));

// --- WINNER TAKES ALL ---
await page.evaluate(()=>document.querySelector('#mode-wta')?.click());
await sleep(1200);
await shot('A1-wta-lobby');
console.log('=== WTA LOBBY ===');
console.log('lobby visible?', await vis('#lobby'));
console.log('lobby full text:\n', await full('#lobby'));
console.log('lobby-pot:', await txt('#lobby-pot'), '| seats:', await txt('#lobby-seats'), '| countdown:', await txt('#lobby-countdown'), '| count-note:', await txt('#lobby-count-note'));
console.log('coachmark:', await txt('#lobby-coachmark'));

// --- Fairness modal (rail info-btn or btn-fair) ---
await page.evaluate(()=>document.querySelector('#mode-solo')?.click()); await sleep(600);
const openedFair = await page.evaluate(()=>{ const el=document.querySelector('#rail-fair-info button, .info-btn, #btn-fair'); if(el){el.click();return true;} return false; });
await sleep(800);
await shot('A2-fair-modal');
console.log('=== FAIRNESS MODAL ===  visible?', await vis('#fair-modal'), 'opened via', openedFair);
console.log(await full('#fair-modal'));
await page.evaluate(()=>document.querySelector('#fair-close')?.click()); await sleep(400);

// --- Help modal (?) ---
await page.evaluate(()=>document.querySelector('#btn-help')?.click());
await sleep(800);
await shot('A3-help-modal');
console.log('=== HELP MODAL === visible?', await vis('#help-modal'));
console.log(await full('#help-modal'));
await page.evaluate(()=>document.querySelector('#help-close')?.click()); await sleep(300);

// --- Sound toggle ---
const beforeSound=await page.evaluate(()=>document.querySelector('#btn-sound')?.getAttribute('aria-pressed')||document.querySelector('#btn-sound')?.className);
await page.evaluate(()=>document.querySelector('#btn-sound')?.click()); await sleep(300);
const afterSound=await page.evaluate(()=>document.querySelector('#btn-sound')?.getAttribute('aria-pressed')||document.querySelector('#btn-sound')?.className);
console.log('sound btn before/after:', beforeSound, '->', afterSound);

await b.close();
console.log('DONE12');
