// Artotty D3 — reach the depth REGIMES. EASY, 5 tiles / 1 trap => 80% survival/section, 9 sections.
// FIX vs d2: keep PIONEERING every turn (detect my turn via canvas cursor==pointer; never press CASH OUT),
// so You descends S1->S9 instead of auto-cashing after the first pick. Capture the board at every NEW
// deepest section (read from the #depth-gauge .is-here rung) so amber(S1-2)/indigo(S3-4)/crimson(S5+)
// are all sampled. Also grab win + a deep death. Runs rounds until crimson (>=S5) or a budget elapses.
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
  return {
    myturn: cz ? getComputedStyle(cz).cursor === 'pointer' : false,
    btn: (document.getElementById('btn-action')?.textContent || '').trim(),
    mult: (document.getElementById('mult-val')?.textContent || '').trim(),
    here, passed,
    bannerUp: !!ban && !ban.hidden && getComputedStyle(ban).display !== 'none',
    bkick: (document.getElementById('banner-kicker')?.textContent || '').trim(),
    bamt: (document.getElementById('banner-amt')?.textContent || '').trim(),
    bsub: (document.getElementById('banner-sub')?.textContent || '').trim(),
  };
});
async function tapRow() { const bb = await (await page.$('#maze')).boundingBox(); await page.mouse.click(bb.x + bb.width * 0.5, bb.y + bb.height * 0.44); }
async function clickSel(sel) { const h = await page.$(sel); const bb = h && await h.boundingBox(); if (bb) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
const regimeOf = (sIdx1) => sIdx1 <= 2 ? 'amber' : (sIdx1 <= 4 ? 'indigo' : 'crimson'); // S1-2 amber, S3-4 indigo, S5+ crimson (0-based 0-1/2-3/4+)

let round = 1, maxDepth = 0, caughtWin = false, caughtDeepDeath = false;
const regimeShot = { amber: false, indigo: false, crimson: false };
await clickSel('#btn-action');
for (let i = 0; i < 1400 && round <= 40 && !(regimeShot.crimson && caughtWin); i++) {
  await sleep(140);
  const R = await read();
  if (R.bannerUp) {
    const isWin = /BANK|WON|TAKE|POT|GOAL/i.test(R.bkick) || (R.bamt.startsWith('+'));
    if (isWin && !caughtWin) { await page.screenshot({ path: `${OUT}/moment-win-d${maxDepth}.png` }); caughtWin = true; console.log(`WIN d=${maxDepth}: ${R.bkick} ${R.bamt} | ${R.bsub}`); }
    if (!isWin && maxDepth >= 3 && !caughtDeepDeath) { await page.screenshot({ path: `${OUT}/moment-deathdeep-d${maxDepth}.png` }); caughtDeepDeath = true; console.log(`DEEP DEATH d=${maxDepth}: ${R.bkick} ${R.bamt} | ${R.bsub}`); }
    round++; maxDepth = 0;
    await sleep(400); await clickSel('#btn-again'); await sleep(200); await clickSel('#btn-action'); await sleep(300);
    continue;
  }
  // new deepest section reached -> capture the board (regime read from the 1-based section index = here+1)
  const depth1 = (R.here >= 0 ? R.here : R.passed) + 1;
  if (depth1 > maxDepth) {
    maxDepth = depth1;
    const reg = regimeOf(depth1);
    await sleep(250); // let the section peek/scene settle
    await page.screenshot({ path: `${OUT}/regime-${reg}-S${depth1}-r${round}.png` });
    if (!regimeShot[reg]) { regimeShot[reg] = true; console.log(`captured ${reg} at S${depth1} (round ${round})`); }
  }
  if (R.myturn) { await tapRow(); await sleep(650); }        // keep pioneering deeper
  else if (/START RUN|PLAY AGAIN/i.test(R.btn)) { await clickSel('#btn-action'); await sleep(300); }
}
console.log('FINAL maxDepthEver regimes:', JSON.stringify(regimeShot), 'rounds:', round, 'caughtWin:', caughtWin, 'caughtDeepDeath:', caughtDeepDeath);
console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
await b.close();
console.log('D3 DONE');
