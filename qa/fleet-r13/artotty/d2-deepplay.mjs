// Artotty D2 — in-game board across depth REGIMES (amber S0-1 / indigo S2-3 / crimson S4+) + win + death.
// EASY mode (best survival), blind pioneering deep. No state hook exists; picks are stochastic so we run
// many rounds until indigo, crimson, a WIN and a DEATH are all captured (or a run budget elapses).
// Captures full board on every mult-val change (=section advance) and the banner whenever it shows.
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
// pre-seed a veteran EASY profile so no doors/intro/help block us; land straight in idle
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => { try { localStorage.setItem('mr_seen_intro3', '1'); localStorage.setItem('mr_seen_help', '1'); localStorage.setItem('mr_seen_intro', '1'); localStorage.setItem('mr_seen_intro2', '1'); localStorage.setItem('mr_difficulty', 'easy'); } catch (e) {} });
await page.goto(URL, { waitUntil: 'load' });
await sleep(600); await page.keyboard.press('Escape'); await sleep(500); // clear entry -> idle
const read = () => page.evaluate(() => ({
  btn: (document.getElementById('btn-action')?.textContent || '').trim(),
  mult: (document.getElementById('mult-val')?.textContent || '').trim(),
  bannerUp: (() => { const e = document.getElementById('banner'); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; })(),
  bkick: (document.getElementById('banner-kicker')?.textContent || '').trim(),
  bamt: (document.getElementById('banner-amt')?.textContent || '').trim(),
  bsub: (document.getElementById('banner-sub')?.textContent || '').trim(),
  diff: (document.getElementById('rail-diff')?.textContent || '').trim(),
}));
async function tapRow(cf, yf) { const bb = await (await page.$('#maze')).boundingBox(); await page.mouse.click(bb.x + bb.width * cf, bb.y + bb.height * yf); }
async function clickSel(sel) { const h = await page.$(sel); const bb = h && await h.boundingBox(); if (bb) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }

let round = 0, sectionShots = 0, lastMult = '', maxSeen = 0;
const caught = { win: false, death: false };
let deepestMultThisRun = 1;
await clickSel('#btn-action'); // START RUN (round 1)
console.log('diff label:', (await read()).diff);
for (let i = 0; i < 900 && round < 30; i++) {
  await sleep(180);
  const R = await read();
  // section advanced -> mult changed: snapshot the board (labelled with the live mult so regime is inferable)
  if (R.mult && R.mult !== lastMult && !R.bannerUp) {
    lastMult = R.mult;
    const mv = parseFloat(R.mult) || 1; if (mv > deepestMultThisRun) deepestMultThisRun = mv;
    const tag = `r${String(round).padStart(2, '0')}-x${R.mult.replace(/[^0-9.]/g, '')}`;
    await page.screenshot({ path: `${OUT}/board-${String(sectionShots).padStart(3, '0')}-${tag}.png` });
    sectionShots++;
    if (mv > maxSeen) maxSeen = mv;
  }
  if (R.bannerUp) {
    const isWin = /BANK|WON|TAKE|POT/i.test(R.bkick) || (R.bamt.startsWith('+') && !/SHORT|LOST|OUT/i.test(R.bkick + R.bsub));
    const kind = isWin ? 'win' : 'death';
    if (!caught[kind]) {
      await page.screenshot({ path: `${OUT}/moment-${kind}-x${String(deepestMultThisRun).replace('.', '_')}.png` });
      caught[kind] = true;
      console.log(`caught ${kind}: kicker="${R.bkick}" amt="${R.bamt}" sub="${R.bsub}" depthMultThisRun=${deepestMultThisRun}`);
    }
    // next round
    deepestMultThisRun = 1; lastMult = '';
    round++;
    await sleep(300);
    await clickSel('#btn-again'); await sleep(200); await clickSel('#btn-action');
    continue;
  }
  // my turn to pick -> pioneer deeper (keep descending; do NOT cash out, we want depth)
  if (/TAP A GLOWING|PICK|PIONEER/i.test(R.btn)) { await tapRow(0.5, 0.44); }
  else if (/START RUN|PLAY AGAIN/i.test(R.btn)) { await clickSel('#btn-action'); }
}
console.log('rounds:', round, 'sectionShots:', sectionShots, 'maxMult:', maxSeen, 'caught:', JSON.stringify(caught));
console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
await b.close();
console.log('D2 DONE');
