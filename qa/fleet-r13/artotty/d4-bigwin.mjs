// Artotty D4 — capture the ESCALATED win celebrations (WIN_TIER_DEEP S3-4, WIN_TIER_FULL S5+).
// Pioneer on EASY until You reaches a target depth, then CASH OUT (#btn-action) to fire the win-beat,
// and grab dense frames of the takeover. Tries for FULL (S5+); banks DEEP (S3-4) as a fallback.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames';
mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8301';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const errors = [], reqfails = [];
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('requestfailed', req => reqfails.push(req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => { try { ['mr_seen_intro3','mr_seen_help','mr_seen_intro','mr_seen_intro2'].forEach(k=>localStorage.setItem(k,'1')); localStorage.setItem('mr_difficulty','easy'); } catch(e){} });
await page.goto(URL, { waitUntil: 'load' });
await sleep(600); await page.keyboard.press('Escape'); await sleep(500);
const read = () => page.evaluate(() => {
  const cz = document.getElementById('maze');
  const rungs = [...document.querySelectorAll('#depth-gauge .depth-rung')];
  const here = rungs.findIndex(r => r.classList.contains('is-here'));
  const passed = rungs.filter(r => r.classList.contains('is-passed')).length;
  const ban = document.getElementById('banner');
  const btn = document.getElementById('btn-action');
  return {
    myturn: cz ? getComputedStyle(cz).cursor === 'pointer' : false,
    btn: (btn?.textContent || '').trim(),
    canCash: /CASH OUT/i.test(btn?.textContent || '') && !btn.disabled,
    here, passed,
    bannerUp: !!ban && !ban.hidden && getComputedStyle(ban).display !== 'none',
    bkick: (document.getElementById('banner-kicker')?.textContent || '').trim(),
    bamt: (document.getElementById('banner-amt')?.textContent || '').trim(),
    brec: (() => { const e = document.getElementById('banner-record'); return e && !e.hidden ? e.textContent.trim() : ''; })(),
  };
});
async function tapRow() { const bb = await (await page.$('#maze')).boundingBox(); await page.mouse.click(bb.x + bb.width * 0.5, bb.y + bb.height * 0.44); }
async function clickSel(sel) { const h = await page.$(sel); const bb = h && await h.boundingBox(); if (bb) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }

const TARGET = 5; // aim FULL takeover (S5+); accept DEEP (>=3) after many rounds
let round = 1, got = { deep: false, full: false }, depth = 0;
await clickSel('#btn-action');
for (let i = 0; i < 1600 && round <= 45 && !got.full; i++) {
  await sleep(120);
  const R = await read();
  depth = (R.here >= 0 ? R.here : R.passed) + 1;
  if (R.bannerUp) { round++; await sleep(300); await clickSel('#btn-again'); await sleep(200); await clickSel('#btn-action'); await sleep(300); continue; }
  const wantCash = R.canCash && (depth >= TARGET || (round >= 12 && depth >= 3));
  if (wantCash) {
    const tier = depth >= 5 ? 'full' : (depth >= 3 ? 'deep' : 'std');
    await clickSel('#btn-action'); // CASH OUT -> win-beat fires
    // dense capture of the celebration
    for (let f = 0; f < 16; f++) { await sleep(130); await page.screenshot({ path: `${OUT}/bigwin-${tier}-S${depth}-r${round}-f${String(f).padStart(2,'0')}.png` }); }
    const AR = await read();
    console.log(`CASHED ${tier} at S${depth}: kicker="${AR.bkick}" amt="${AR.bamt}" record="${AR.brec}"`);
    got[tier] = true;
    round++; await sleep(300); await clickSel('#btn-again'); await sleep(200); await clickSel('#btn-action'); await sleep(300);
    continue;
  }
  if (R.myturn) { await tapRow(); await sleep(600); }
  else if (/START RUN|PLAY AGAIN/i.test(R.btn)) { await clickSel('#btn-action'); await sleep(300); }
}
console.log('got:', JSON.stringify(got), 'rounds:', round);
console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
await b.close();
console.log('D4 DONE');
