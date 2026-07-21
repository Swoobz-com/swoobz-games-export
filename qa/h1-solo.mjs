import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-h1/';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await sleep(500);

const status = () => page.evaluate(() => (document.getElementById('turn-status')?.textContent || '').trim());
const btn = () => page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
const ember = () => page.evaluate(() => document.getElementById('mult-fill')?.style.width || '');
const here = () => page.evaluate(() => [...document.querySelectorAll('#depth-gauge .depth-rung')].findIndex(r => r.classList.contains('is-here')));
const ringT = () => page.evaluate(() => getComputedStyle(document.getElementById('hud-timer')).getPropertyValue('--t').trim());
async function clickSel(sel) { const el = await page.$(sel); const b = await el.boundingBox(); await page.mouse.click(b.x + b.width/2, b.y + b.height/2); }
async function tapRow(f) { const b = await (await page.$('#maze')).boundingBox(); await page.mouse.click(b.x + b.width*f, b.y + b.height*0.5); }

await clickSel('#btn-action');   // START RUN
let gotB=false, gotBdeep=false, gotTicker=false, gotD=false, gotDeep=false;
let cols=[0.5,0.3,0.7,0.4,0.6], ci=0, maxHere=-1;
for (let i=0; i<1400 && !(gotBdeep && gotTicker && gotD && gotDeep); i++) {
  await sleep(80);
  const s = await status(), t = await btn(), h = await here();
  if (h>maxHere) maxHere=h;
  if (/YOUR TURN/i.test(s)) {
    if (!gotB) { await sleep(200); await page.screenshot({ path: OUT+'b-your-turn-s1.png' }); gotB=true; }
    if (!gotBdeep && h>=1) { await sleep(260); await page.screenshot({ path: OUT+'b-your-turn.png' }); console.log('B(deep) here=S'+(h+1),'ring',await ringT(),'ember',await ember(),'btn',JSON.stringify(t)); gotBdeep=true; }
    await sleep(120); await tapRow(cols[ci++ % cols.length]);   // pioneer, varying column
  } else if (/is choosing/i.test(s)) {
    if (!gotTicker && /is crossing/i.test(t)) { await page.screenshot({ path: OUT+'a-solo-ticker.png' }); console.log('A(ticker) btn=',JSON.stringify(t)); gotTicker=true; }
    if (!gotD && h>=1) {
      await page.screenshot({ path: OUT+'d-depth-gauge.png' });
      const rb = await (await page.$('#rail')).boundingBox();
      await page.screenshot({ path: OUT+'d-rail-crop.png', clip: { x: rb.x, y: rb.y, width: rb.width, height: rb.height } });
      console.log('D here=S'+(h+1),'ember',await ember()); gotD=true;
    }
    if (!gotDeep && h>=2) { await page.screenshot({ path: OUT+'a-solo-deep.png' }); console.log('deep here=S'+(h+1),'ember',await ember(),'btn',JSON.stringify(t)); gotDeep=true; }
  } else if (/^(START RUN|PLAY AGAIN)/i.test(t)) {
    await clickSel('#btn-action');   // precise restart only
  }
}
console.log('SOLO: ticker',gotTicker,'| B',gotB,'| Bdeep',gotBdeep,'| D',gotD,'| deep',gotDeep,'| maxHere=S'+(maxHere+1));
await browser.close();
