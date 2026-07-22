// Jesse walk 2: difficulty copy + intro cinematic (read dialogue) + land in game, dump HUD/board.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'shots'; mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8304';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const errors = [], reqfails = [];
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  userDataDir: 'C:\\Users\\Erstr\\AppData\\Local\\Temp\\claude-jesse-prof-'+Date.now(),
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR '+e.message));
page.on('requestfailed', r => reqfails.push(r.url()+' :: '+(r.failure()&&r.failure().errorText)));
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
const txt = async (s) => page.evaluate((x)=>{const e=document.querySelector(x);return e?(e.innerText||'').replace(/\n+/g,' | ').trim():'<<absent>>';}, s);
const vis = async (s) => page.evaluate((x)=>{const e=document.querySelector(x);if(!e)return false;const c=getComputedStyle(e);return !e.hidden&&c.display!=='none'&&c.visibility!=='hidden'&&e.offsetParent!==null;}, s);
const shot = async (n)=>{await page.screenshot({path:`${OUT}/${n}.png`});console.log('shot',n);};

await page.goto(URL,{waitUntil:'load'}); await sleep(2600);

// difficulty copy variations
for (const d of ['EASY','HARD','NORMAL']) {
  await page.evaluate((label)=>{ [...document.querySelectorAll('#entry-overlay .entry-diff-opt,#entry-overlay button')].forEach(el=>{ if((el.innerText||'').trim()===label) el.click(); }); }, d);
  await sleep(300);
  console.log(`DIFF ${d}: copy = "${await txt('#entry-diff-copy')}"`);
}
// set HARD to capture its board later? keep NORMAL. Start descent WITH intro.
await (await page.$('#entry-start')).click();
console.log('clicked START DESCENT');
await sleep(700); await shot('10-intro-a');
// capture intro beats + dialogue text
const beats=[[1200,'11-intro'],[2600,'12-intro'],[4200,'13-intro'],[6200,'14-intro'],[8200,'15-intro-boss']];
let prev=700;
for (const [t,n] of beats){ await sleep(t-prev); prev=t; await shot(n);
  console.log(`t=${t} who="${await txt('#intro-who')}" line="${await txt('#intro-line')}" introVis=${await vis('#intro-overlay')}`); }
// let intro finish or wait for game
await sleep(4000);
console.log('after intro: introVis=', await vis('#intro-overlay'), ' stageVis=', await vis('#stage'));
await shot('16-postintro');

// Dump HUD / cockpit the player now sees
console.log('=== GAME HUD ===');
console.log('balance:', await txt('#balance'));
console.log('bet-val:', await txt('#bet-val'));
console.log('btn-action:', await txt('#btn-action'));
console.log('mult label:', await txt('#hud-mult-label'), '| mult-val:', await txt('#mult-val'), '| mult-next:', await txt('#mult-next'));
console.log('timer label:', await txt('#timer-label'), '| timer-val:', await txt('#timer-val'));
console.log('turn-status:', await txt('#turn-status'));
console.log('rail-diff:', await txt('#rail-diff'), '| depth-gauge:', await txt('#depth-gauge'), '| round-count:', await txt('#round-count'));
console.log('full rail text:'); console.log(await page.evaluate(()=>document.querySelector('#rail')?.innerText||'<<none>>'));
console.log('full stage/maze area text:'); console.log(await page.evaluate(()=>document.querySelector('#stage')?.innerText||'<<none>>'));

await b.close();
console.log('=== REQFAILS:', reqfails.length?reqfails.join(' | '):'NONE');
console.log('=== ERRORS:', errors.length?errors.join(' | '):'NONE');
console.log('DONE2');
