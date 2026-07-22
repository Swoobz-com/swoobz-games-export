// Jesse fresh-player walk 1: doors -> entry -> intro -> board. Dump on-screen TEXT + screenshots.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'shots';
mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8304';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const errors = [], reqfails = [];

const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  userDataDir: 'C:\\Users\\Erstr\\AppData\\Local\\Temp\\claude-jesse-prof-'+Date.now(),
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('requestfailed', r => reqfails.push(r.url() + ' :: ' + (r.failure() && r.failure().errorText)));
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });

const txt = async (sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? (e.innerText||'').replace(/\n+/g,' | ').trim() : '<<absent>>'; }, sel);
const vis = async (sel) => page.evaluate((s) => { const e = document.querySelector(s); if(!e) return false; const cs=getComputedStyle(e); return !e.hidden && cs.display!=='none' && cs.visibility!=='hidden' && e.offsetParent!==null; }, sel);
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('shot', n); };

await page.goto(URL, { waitUntil: 'load' });
await sleep(500);
await shot('01-load-doors');
await sleep(2600); // doors slide
await shot('02-entry');

// Dump the entry screen the player sees
console.log('=== ENTRY SCREEN TEXT ===');
console.log('entry-overlay visible:', await vis('#entry-overlay'));
console.log('stake:', await txt('#entry-stake'));
console.log('diff-copy:', await txt('#entry-diff-copy'));
console.log('start btn:', await txt('#entry-start'));
console.log('skip row:', await txt('#entry-skip-row'));
console.log('full entry innerText:');
console.log(await page.evaluate(()=>document.querySelector('#entry-overlay')?.innerText||'<<none>>'));

// Look for a difficulty selector: dump any buttons in entry-overlay
console.log('=== ENTRY BUTTONS ===');
console.log(await page.evaluate(()=>{
  const ov=document.querySelector('#entry-overlay'); if(!ov) return '<<no overlay>>';
  return [...ov.querySelectorAll('button,[role=button],input')].map(el=>
    (el.id||el.className||el.tagName)+' :: "'+((el.innerText||el.value||'').trim())+'"'+(el.getAttribute('aria-pressed')?' pressed='+el.getAttribute('aria-pressed'):'')).join('\n');
}));

// stake stepper: click + a few times, watch stake value
await (await page.$('#entry-plus'))?.click(); await sleep(250);
await (await page.$('#entry-plus'))?.click(); await sleep(250);
console.log('stake after +2:', await txt('#entry-stake'), '| diff-copy:', await txt('#entry-diff-copy'));
await shot('03-entry-stake-up');

await b.close();
console.log('=== REQFAILS:', reqfails.length? reqfails.join(' | '):'NONE');
console.log('=== ERRORS:', errors.length? errors.join(' | '):'NONE');
console.log('DONE1');
