// R13 affordance safety-net check: WTA 6-seat field OVERFLOWS the rail-list at 1366x768, so the
// bottom-fade + visible-scrollbar affordance must engage (is-scrollable class + mask-image). Proves the
// affordance is live, not dead code.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-r13-railfix/';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1366, height: 768, deviceScaleFactor: 1 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await sleep(1600);
async function click(sel){ const el=await page.$(sel); if(!el) return false; const b=await el.boundingBox(); await page.mouse.click(b.x+b.width/2,b.y+b.height/2); return true; }
// Escape the entry stake screen → idle playable game (no auto-start), then switch to WTA.
await page.keyboard.press('Escape'); await sleep(500);
await click('#mode-wta'); await sleep(600);
await click('#lobby-join'); await sleep(500);
await click('#lobby-join'); await sleep(500);   // second join fills field toward 6, drops countdown
// wait for the round to populate the rail
for (let i=0;i<80;i++){ await sleep(150); const n = await page.evaluate(()=>document.querySelectorAll('#rail-list .rival').length); if (n>=5) break; }
const probe = await page.evaluate(() => {
  const list = document.getElementById('rail-list');
  const rows=[...list.querySelectorAll('.rival')]; const lb=list.getBoundingClientRect();
  const cs=getComputedStyle(list);
  return { rowCount:rows.length, clientHeight:list.clientHeight, scrollHeight:list.scrollHeight,
    overflowNeeded:list.scrollHeight>list.clientHeight+1, isScrollableClass:list.classList.contains('is-scrollable'),
    hasMask:(cs.maskImage!=='none')||(cs.webkitMaskImage!=='none'), scrollbarWidth:cs.scrollbarWidth };
});
console.log('WTA RAIL PROBE @1366x768:'); console.log(JSON.stringify(probe,null,2));
console.log('AFFORDANCE FIRES = ' + (!probe.overflowNeeded ? 'n/a (no overflow)' : (probe.isScrollableClass && probe.hasMask)));
const rb = await (await page.$('#rail')).boundingBox();
await page.screenshot({ path: OUT+'rail-wta-crop.png', clip:{x:rb.x,y:rb.y,width:rb.width,height:rb.height} });
await browser.close();
