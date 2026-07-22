// R13 rail-clip fix verification (codotty, for autisk fleet-r13).
// Renders solo mid-round at EXACTLY 1366x768 (deviceScaleFactor 1, to match DOM px), captures a
// screenshot, and re-runs autisk's DOM query on .rail-list (clientHeight vs scrollHeight + the 4th
// runner's row position) to confirm all 4 rows are visible OR a clear scroll affordance is present.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-r13-railfix/';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1366, height: 768, deviceScaleFactor: 1 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await sleep(1600);   // let the shoji doors slide open and the entry stake screen settle

const status = () => page.evaluate(() => (document.getElementById('turn-status')?.textContent || '').trim());
const btn = () => page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
async function clickSel(sel) { const el = await page.$(sel); const b = await el.boundingBox(); await page.mouse.click(b.x + b.width/2, b.y + b.height/2); }
async function tapRow(f) { const b = await (await page.$('#maze')).boundingBox(); await page.mouse.click(b.x + b.width*f, b.y + b.height*0.5); }

// Entry stake screen: tick "skip the intro this time", then START DESCENT (confirmEntry auto-starts the round).
await page.evaluate(() => { const c = document.getElementById('entry-skip-check'); if (c) c.checked = true; });
await clickSel('#entry-start');
await sleep(800);
// advance a couple turns so we are unmistakably mid-round with the rail populated
let cols=[0.5,0.35,0.65,0.45], ci=0, took=false;
for (let i=0; i<400 && !took; i++) {
  await sleep(80);
  const s = await status(), t = await btn();
  if (/YOUR TURN/i.test(s)) {
    if (ci >= 2) { await sleep(200); took = true; break; }   // mid-round after 2 pioneer steps
    await sleep(120); await tapRow(cols[ci++ % cols.length]);
  } else if (/^(START RUN|PLAY AGAIN)/i.test(t)) {
    await clickSel('#btn-action');
  }
}

// --- autisk's DOM query, re-run on the fixed build ---
const probe = await page.evaluate(() => {
  const list = document.getElementById('rail-list');
  const rows = [...list.querySelectorAll('.rival')];
  const lb = list.getBoundingClientRect();
  const names = rows.map(r => (r.querySelector('.rival-name')?.textContent || '').trim());
  const last = rows[rows.length - 1];
  const lastRect = last ? last.getBoundingClientRect() : null;
  const cs = getComputedStyle(list);
  return {
    rowCount: rows.length,
    names,
    clientHeight: list.clientHeight,
    scrollHeight: list.scrollHeight,
    listTop: Math.round(lb.top), listBottom: Math.round(lb.bottom),
    lastRowTopRelToList: lastRect ? Math.round(lastRect.top - lb.top) : null,
    lastRowBottomRelToList: lastRect ? Math.round(lastRect.bottom - lb.top) : null,
    lastRowFullyVisible: lastRect ? (lastRect.bottom <= lb.bottom + 0.5 && lastRect.top >= lb.top - 0.5) : null,
    isScrollableClass: list.classList.contains('is-scrollable'),
    overflowNeeded: list.scrollHeight > list.clientHeight + 1,
    hasMask: cs.maskImage !== 'none' || cs.webkitMaskImage !== 'none',
    scrollbarWidth: cs.scrollbarWidth,
  };
});
console.log('RAIL PROBE @1366x768 solo mid-round:');
console.log(JSON.stringify(probe, null, 2));
const allVisible = probe.lastRowFullyVisible === true && !probe.overflowNeeded;
const affordance = probe.overflowNeeded ? (probe.isScrollableClass && probe.hasMask) : false;
console.log('VERDICT: allFourVisible=' + allVisible + ' | scrollAffordancePresent=' + affordance +
  ' | PASS=' + (allVisible || affordance));

await page.screenshot({ path: OUT + 'rail-1366x768-midround.png' });
const rb = await (await page.$('#rail')).boundingBox();
await page.screenshot({ path: OUT + 'rail-crop.png', clip: { x: rb.x, y: rb.y, width: rb.width, height: rb.height } });
console.log('screenshots -> ' + OUT);
await browser.close();
