import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-h1/';
mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8178';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

async function open(w, h) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1.5 });
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(500);
  return page;
}
const status = (p) => p.evaluate(() => (document.getElementById('turn-status')?.textContent || '').trim());
const btn = (p) => p.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
const ember = (p) => p.evaluate(() => document.getElementById('mult-fill')?.style.width || '');
const here = (p) => p.evaluate(() => [...document.querySelectorAll('#depth-gauge .depth-rung')].findIndex(r => r.classList.contains('is-here')));
const ringT = (p) => p.evaluate(() => getComputedStyle(document.getElementById('hud-timer')).getPropertyValue('--t').trim());
async function clickSel(p, sel) { const el = await p.$(sel); const b = await el.boundingBox(); await p.mouse.click(b.x + b.width/2, b.y + b.height/2); }
async function tapRow(p, f) { const b = await (await p.$('#maze')).boundingBox(); await p.mouse.click(b.x + b.width*f, b.y + b.height*0.5); }

// ================= SOLO session: frames a-solo-ticker, b-your-turn, d-depth-gauge =================
{
  const page = await open(1180, 780);
  await clickSel(page, '#btn-action');   // START RUN
  let gotTicker=false, gotB=false, gotD=false, gotDeep=false;
  for (let i=0; i<600 && !(gotTicker && gotB && gotD && gotDeep); i++) {
    await sleep(90);
    const s = await status(page); const t = await btn(page); const h = await here(page);
    if (/YOUR TURN/i.test(s)) {
      if (!gotB) { await sleep(260); await page.screenshot({ path: OUT+'b-your-turn.png' }); console.log('B captured, ring --t=', await ringT(page), 'ember=', await ember(page)); gotB=true; }
      await tapRow(page, 0.5);            // pioneer center to keep climbing
    } else if (/is choosing/i.test(s)) {
      if (!gotTicker && /is crossing/i.test(t)) { await page.screenshot({ path: OUT+'a-solo-ticker.png' }); console.log('A(solo ticker) captured, btn=', JSON.stringify(t)); gotTicker=true; }
      if (!gotD && h>=1) {
        await page.screenshot({ path: OUT+'d-depth-gauge.png' });
        const rail = await page.$('#rail'); const rb = await rail.boundingBox();
        await page.screenshot({ path: OUT+'d-rail-crop.png', clip: { x: rb.x, y: rb.y, width: rb.width, height: rb.height } });
        console.log('D captured, here=S'+(h+1)); gotD=true;
      }
      if (!gotDeep && h>=2) { await page.screenshot({ path: OUT+'a-solo-deep.png' }); console.log('solo-deep captured here=S'+(h+1), 'ember=', await ember(page), 'btn=', JSON.stringify(t)); gotDeep=true; }
    } else if (/START RUN|PLAY AGAIN|bomb|banked|took|out\b/i.test(t+' '+s)) {
      await clickSel(page, '#btn-action');   // restart after a bust/end
    }
  }
  console.log('SOLO done: ticker', gotTicker, '| B', gotB, '| D', gotD, '| deep', gotDeep);
  await page.close();
}

// ================= WTA session: frame a-wta (filled ember + ticker + ring) =================
{
  const page = await open(1180, 780);
  await clickSel(page, '#mode-wta'); await sleep(300);
  await clickSel(page, '.stake-chip'); await sleep(150);
  await clickSel(page, '#btn-action'); await sleep(250);   // JOIN
  await clickSel(page, '#btn-action'); await sleep(250);   // START NOW
  let gotWta=false;
  for (let i=0; i<800 && !gotWta; i++) {
    await sleep(70);
    const s = await status(page); const t = await btn(page); const h = await here(page);
    if (/YOUR TURN/i.test(s)) { await tapRow(page, 0.5); continue; }
    if (/is crossing/i.test(t) && h>=1) { await page.screenshot({ path: OUT+'a-wta-midrun.png' }); console.log('A(wta) captured here=S'+(h+1), 'ember=', await ember(page), 'btn=', JSON.stringify(t)); gotWta=true; }
    if (/BACK TO LOBBY/i.test(t)) { await clickSel(page, '#btn-action'); await sleep(200); await clickSel(page, '#btn-action'); await sleep(200); await clickSel(page, '#btn-action'); }
  }
  console.log('WTA done:', gotWta);
  await page.close();
}

// ================= NARROW 412 session: frame c (status pill own row, no overlap) =================
{
  const page = await open(412, 820);
  await clickSel(page, '#btn-action');   // START RUN
  let gotC=false;
  for (let i=0; i<400 && !gotC; i++) {
    await sleep(90);
    const s = await status(page); const t = await btn(page);
    if (/YOUR TURN|is choosing|is crossing|shuffl|bomb this section/i.test(s+' '+t)) {
      await sleep(200); await page.screenshot({ path: OUT+'c-narrow-412.png' });
      const box = await page.evaluate(() => {
        const g = (id) => { const e=document.getElementById(id); if(!e) return null; const r=e.getBoundingClientRect(); return {top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right)}; };
        return { mult:g('hud-mult'), timer:g('hud-timer'), status:g('turn-status') };
      });
      console.log('C captured, geometry:', JSON.stringify(box));
      gotC=true;
    }
    if (/YOUR TURN/i.test(s)) await tapRow(page, 0.5);
    else if (/START RUN|PLAY AGAIN/i.test(t)) await clickSel(page, '#btn-action');
  }
  console.log('NARROW done:', gotC);
  await page.close();
}

await browser.close();
console.log('ALL CAPTURES DONE');
