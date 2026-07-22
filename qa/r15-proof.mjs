// R15 proof driver — verifies every R15 work-order item on a REAL headless Chrome against my own
// server on :8310 (8178 is Tim's live server, off-limits). Zero-tolerance requestfailed/console-error
// listeners. Frames → qa/frames-r15/. Emits a JSON summary at the end.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:8310';
const OUT = 'qa/frames-r15';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const errors = [], reqfails = [];
const summary = {};

const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('requestfailed', req => reqfails.push(req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });

// ---------------------------------------------------------------------------
// PHASE 1 — ENTRY screen across the device × orientation matrix (item 1)
// ---------------------------------------------------------------------------
const DEVICES = [
  { name: 'pixel7',  w: 412, h: 915, dpr: 2.625 },
  { name: 'iphone14pro', w: 393, h: 852, dpr: 3 },
];
summary.entry = [];
for (const d of DEVICES) {
  for (const land of [false, true]) {
    const w = land ? d.h : d.w, h = land ? d.w : d.h;
    const tag = `${d.name}-${land ? 'landscape' : 'portrait'}`;
    await page.setViewport({ width: w, height: h, deviceScaleFactor: d.dpr, isMobile: true, hasTouch: true, isLandscape: land });
    // fresh localStorage so the entry shows WITH the 'skip the intro' checkbox (unseen intro)
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await page.goto(URL, { waitUntil: 'load' });
    // wait for the shoji loading doors to finish sliding + fully remove (else they intercept the tap)
    for (let w = 0; w < 60; w++) { const gone = await page.evaluate(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }); if (gone) break; await sleep(100); }
    await sleep(300);
    const info = await page.evaluate((vh) => {
      const ov = document.getElementById('entry-overlay');
      const cta = document.getElementById('entry-start');
      const chk = document.getElementById('entry-skip-check');
      const chkRow = document.getElementById('entry-skip-row');
      const r = cta ? cta.getBoundingClientRect() : null;
      const cr = chkRow ? chkRow.getBoundingClientRect() : null;
      return {
        entryShown: ov && !ov.hidden,
        cta: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) } : null,
        ctaInViewport: r ? (r.top >= 0 && r.bottom <= vh + 0.5) : false,
        checkRowVisible: cr ? (cr.top >= 0 && cr.bottom <= vh + 0.5) : null,
        vh,
      };
    }, h);
    await shot(`10-entry-${tag}`);
    // prove TAPPABLE: if the CTA sits below the fold, the scroll fallback brings it into view, then tap it.
    let scrolledToReach = false;
    if (!info.ctaInViewport) {
      await page.evaluate(() => document.getElementById('entry-start').scrollIntoView({ block: 'center' }));
      await sleep(250); scrolledToReach = true; await shot(`10-entry-${tag}-scrolled`);
    }
    const cbb = await (await page.$('#entry-start')).boundingBox();
    await page.mouse.click(cbb.x + cbb.width / 2, cbb.y + cbb.height / 2);
    await sleep(500);
    const afterTap = await page.evaluate(() => {
      const ov = document.getElementById('entry-overlay');
      const intro = document.getElementById('intro-overlay');
      return { entryHidden: !ov || ov.hidden, introUp: intro && !intro.hidden };
    });
    summary.entry.push({ tag, viewport: `${w}x${h}`, dpr: d.dpr, ...info,
      ctaTappable: afterTap.entryHidden, introFiredOrStarted: afterTap.introUp || afterTap.entryHidden, scrolledToReach });
    await shot(`10-entry-${tag}-aftertap`);
  }
}

// ---------------------------------------------------------------------------
// From here on use a desktop viewport for board / win / intro captures
// ---------------------------------------------------------------------------
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5, isMobile: false, hasTouch: false, isLandscape: false });

// helper reads
const read = () => page.evaluate(() => {
  const cz = document.getElementById('maze');
  const rungs = [...document.querySelectorAll('#depth-gauge .depth-rung')];
  const here = rungs.findIndex(r => r.classList.contains('is-here'));
  const passed = rungs.filter(r => r.classList.contains('is-passed')).length;
  const ban = document.getElementById('banner');
  const btn = document.getElementById('btn-action');
  const status = document.getElementById('turn-status');
  return {
    myturn: cz ? getComputedStyle(cz).cursor === 'pointer' : false,
    btnTxt: (btn?.textContent || '').trim(),
    btnDisabled: !!(btn && btn.disabled),
    btnPointer: btn ? getComputedStyle(btn).pointerEvents : '',
    isCashout: !!(btn && btn.classList.contains('is-cashout')),
    canCash: /CASH OUT/i.test(btn?.textContent || '') && !!btn && !btn.disabled,
    here, passed,
    statusTxt: (status?.textContent || '').trim(),
    bannerUp: !!ban && !ban.hidden && getComputedStyle(ban).display !== 'none',
    bkick: (document.getElementById('banner-kicker')?.textContent || '').trim(),
    bsub: (document.getElementById('banner-sub')?.textContent || '').trim(),
    bamt: (document.getElementById('banner-amt')?.textContent || '').trim(),
    mult: (document.getElementById('mult-val')?.textContent || '').trim(),
  };
});
async function tapRow() { const bb = await (await page.$('#maze')).boundingBox(); await page.mouse.click(bb.x + bb.width * 0.5, bb.y + bb.height * 0.44); }
async function clickSel(sel) { const hnd = await page.$(sel); const bb = hnd && await hnd.boundingBox(); if (bb) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }

// set easy + skip intro so runs start fast, then reload
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => { try { ['mr_seen_intro3','mr_seen_help','mr_seen_intro','mr_seen_intro2'].forEach(k=>localStorage.setItem(k,'1')); localStorage.setItem('mr_difficulty','easy'); } catch(e){} });
await page.goto(URL, { waitUntil: 'load' });
await sleep(600); await page.keyboard.press('Escape'); await sleep(500);

// ---------------------------------------------------------------------------
// PHASE 2+3 — BOARD wash (item 2) + TIER win frames (item 4) + shuffle-suppress (6b) + death recap (6a)
// Pioneer on easy; capture amber board, a shuffle frame, deeper-regime board, tier-0 + tier-2 wins, a death.
// ---------------------------------------------------------------------------
summary.board = {}; summary.shuffle = {}; summary.tier0 = {}; summary.tier2 = {}; summary.death = {};
await clickSel('#btn-action'); // START RUN
await sleep(400);
// grab a shuffle-phase frame + button state right after start
{
  let cap = null;
  for (let i = 0; i < 30; i++) {
    const R = await read();
    if (/shuffling/i.test(R.statusTxt) || /shuffling/i.test(R.btnTxt)) { cap = R; break; }
    await sleep(90);
  }
  if (cap) {
    await shot('40-shuffle-phase');
    summary.shuffle = { statusTxt: cap.statusTxt, btnTxt: cap.btnTxt, btnDisabled: cap.btnDisabled,
      btnPointer: cap.btnPointer, isCashout: cap.isCashout,
      suppressed: (!cap.isCashout && cap.btnDisabled && cap.btnPointer === 'none' && !/CASH OUT/i.test(cap.btnTxt)) };
  }
}
// amber S1 board (first turn)
for (let i = 0; i < 40; i++) { const R = await read(); if (R.myturn) break; await sleep(120); }
await shot('20-board-amber-S1');
summary.board.amber = (await read()).mult;

// Now play many rounds: capture a deeper regime board, a tier-0 cash, a tier-2 cash, and a death recap.
let round = 1, depthNow = 0;
let gotDeepBoard = false, gotTier0 = false, gotTier2 = false, gotDeath = false;
for (let i = 0; i < 2600 && round <= 70 && !(gotTier2 && gotDeath && gotDeepBoard && gotTier0); i++) {
  await sleep(110);
  const R = await read();
  depthNow = (R.here >= 0 ? R.here : R.passed) + 1;

  // capture a deeper-regime board (indigo S3+ / crimson S5+) once, mid-turn
  if (!gotDeepBoard && R.myturn && depthNow >= 3) {
    await shot(`21-board-deep-S${depthNow}`); summary.board.deep = { section: depthNow, mult: R.mult }; gotDeepBoard = true;
  }

  if (R.bannerUp) {
    // read the settle banner: classify death vs win
    if (/TRAP/i.test(R.bkick) && !gotDeath) {
      await shot('60-death-recap'); summary.death = { kicker: R.bkick, sub: R.bsub, amt: R.bamt, multHudAtDeath: R.mult }; gotDeath = true;
    }
    round++; await sleep(250); await clickSel('#btn-again'); await sleep(200); await clickSel('#btn-action'); await sleep(300); continue;
  }

  // decide cash targets: tier-0 (cash at S1-2) once, tier-2 (cash at S5+; accept deep S3-4 late as fallback)
  if (R.canCash) {
    if (!gotTier0 && depthNow <= 2) {
      await clickSel('#btn-action');
      for (let f = 0; f < 10; f++) { await sleep(120); await shot(`30-tier0-win-S${depthNow}-f${String(f).padStart(2,'0')}`); }
      summary.tier0 = { section: depthNow, kicker: (await read()).bkick }; gotTier0 = true;
      round++; await sleep(250); await clickSel('#btn-again'); await sleep(200); await clickSel('#btn-action'); await sleep(300); continue;
    }
    const wantFull = depthNow >= 5 || (round >= 20 && depthNow >= 5) || (round >= 40 && depthNow >= 4);
    if (!gotTier2 && wantFull) {
      await clickSel('#btn-action'); // CASH OUT -> tier-2 win-beat + crimson edge-flare
      for (let f = 0; f < 16; f++) { await sleep(120); await shot(`31-tier2-win-S${depthNow}-f${String(f).padStart(2,'0')}`); }
      summary.tier2 = { section: depthNow, kicker: (await read()).bkick }; gotTier2 = true;
      round++; await sleep(250); await clickSel('#btn-again'); await sleep(200); await clickSel('#btn-action'); await sleep(300); continue;
    }
  }
  if (R.myturn) { await tapRow(); await sleep(500); }
  else if (/START RUN|PLAY AGAIN/i.test(R.btnTxt)) { await clickSel('#btn-action'); await sleep(300); }
}
summary.tierProgress = { gotTier0, gotTier2, gotDeepBoard, gotDeath, rounds: round };

// ---------------------------------------------------------------------------
// PHASE 4+5 — INTRO exterior beat (item 5) + skip-button touch-target measure (item 3)
// ---------------------------------------------------------------------------
await page.evaluate(() => { try { window.MazeIntro && window.MazeIntro.play && window.MazeIntro.play(function(){}); } catch(e){} });
await sleep(1400);
// measure skip button box
const skipBox = await page.evaluate(() => { const s = document.getElementById('intro-skip'); if (!s) return null; const r = s.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: s.textContent.trim() }; });
summary.skipButton = skipBox ? { ...skipBox, meetsTarget: skipBox.w >= 44 && skipBox.h >= 44 } : null;
await shot('50-intro-exterior-beat');
await sleep(1400); await shot('51-intro-exterior-beat-later');
// reduced-motion 'continue' skip measure — separate context
{
  const p2 = await b.newPage();
  await p2.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p2.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
  await p2.goto(URL, { waitUntil: 'domcontentloaded' });
  await p2.evaluate(() => { try { localStorage.clear(); ['mr_seen_intro3'].forEach(k=>localStorage.removeItem(k)); } catch(e){} });
  await p2.goto(URL, { waitUntil: 'load' });
  await sleep(700);
  // dismiss entry (escape) then replay intro under reduced motion
  await p2.keyboard.press('Escape'); await sleep(300);
  await p2.evaluate(() => { try { window.MazeIntro && window.MazeIntro.play && window.MazeIntro.play(function(){}); } catch(e){} });
  await sleep(800);
  const contBox = await p2.evaluate(() => { const s = document.getElementById('intro-skip'); if (!s) return null; const r = s.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: s.textContent.trim() }; });
  summary.continueButton = contBox ? { ...contBox, meetsTarget: contBox.w >= 44 && contBox.h >= 44 } : null;
  await p2.screenshot({ path: `${OUT}/52-intro-reduced-continue.png` });
  await p2.close();
}

// ---------------------------------------------------------------------------
// PHASE 6b — DEPTH-0 death: die on the FIRST pick so the HUD only ever showed 1.00x; recap must say 1.00x
// (item 6a). Pioneer the first tile immediately each round until a first-pick death lands.
// ---------------------------------------------------------------------------
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto(URL, { waitUntil: 'load' });
await sleep(600); await page.keyboard.press('Escape'); await sleep(400);
summary.deathDepth0 = { captured: false };
for (let r = 0; r < 40 && !summary.deathDepth0.captured; r++) {
  await clickSel('#btn-action'); // START RUN / PLAY AGAIN
  await sleep(300);
  // wait for YOUR first turn (depth 0), then immediately pioneer a tile
  let tookTurn = false;
  for (let i = 0; i < 40; i++) {
    const R = await read();
    if (R.bannerUp) break;
    if (R.myturn && (R.here <= 0)) { await tapRow(); tookTurn = true; break; }
    if (R.myturn) { break; } // already past depth 0 this round; abandon to next round
    await sleep(110);
  }
  if (!tookTurn) { // ran past depth 0 — cash/skip out to reset
    const R = await read();
    if (R.canCash) { await clickSel('#btn-action'); }
    await sleep(400);
    for (let i = 0; i < 30; i++) { if ((await read()).bannerUp) break; await sleep(150); }
    await clickSel('#btn-again'); await sleep(250); continue;
  }
  // resolve: did we die at depth 0?
  await sleep(900);
  for (let i = 0; i < 25; i++) { if ((await read()).bannerUp) break; await sleep(120); }
  const RB = await read();
  if (RB.bannerUp && /TRAP/i.test(RB.bkick) && /section S1/i.test(RB.bsub)) {
    await shot('62-death-depth0-recap');
    summary.deathDepth0 = { captured: true, kicker: RB.bkick, sub: RB.bsub, amt: RB.bamt, hudMult: RB.mult };
  }
  await clickSel('#btn-again'); await sleep(250);
}

summary.reqfails = reqfails.length ? reqfails : 'NONE';
summary.consoleErrors = errors.length ? errors : 'NONE';
console.log(JSON.stringify(summary, null, 2));
await b.close();
console.log('R15 PROOF DONE');
