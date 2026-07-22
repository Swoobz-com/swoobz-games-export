// Mobile Touch QA — TRAP CASTLE (Maze Runner) R13 build. READ-ONLY reviewer: writes ONLY under
// qa/fleet-r13/mobile/. Server: http://127.0.0.1:8305 (QA-owned copy of serve.mjs; port 8178 is
// Tim's live server, untouched). Real CDP touch emulation via puppeteer-core (this repo's own
// driver convention — see qa/mobile16b-run.mjs, qa/r13-proof.mjs).
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://127.0.0.1:8305';
const OUT = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\maze-runner\\qa\\fleet-r13\\mobile';

const DEVICES = [
  { name: 'pixel7-portrait', width: 412, height: 915, dsf: 2.625 },
  { name: 'pixel7-landscape', width: 915, height: 412, dsf: 2.625 },
  { name: 'iphone14pro-portrait', width: 393, height: 852, dsf: 3 },
  { name: 'iphone14pro-landscape', width: 852, height: 393, dsf: 3 },
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function measureAll(page, sels) {
  return page.evaluate((sels) => {
    const out = {};
    for (const [k, sel] of Object.entries(sels)) {
      const el = document.querySelector(sel);
      if (!el) { out[k] = null; continue; }
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      out[k] = {
        x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2,
        touchAction: cs.touchAction, display: cs.display, visibility: cs.visibility,
        pointerEvents: cs.pointerEvents,
      };
    }
    return out;
  }, sels);
}

function rectsOverlap(a, b) {
  if (!a || !b) return null;
  return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
}

async function newPage(browser, dev) {
  const page = await browser.newPage();
  await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.dsf, isMobile: true, hasTouch: true });
  const errors = []; const reqfails = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  page.on('requestfailed', req => reqfails.push(req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
  return { page, errors, reqfails };
}

// ===================== MAIN ENTRY + IN-GAME PASS (portrait only, full depth) =====================
async function runFull(dev) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const { page, errors, reqfails } = await newPage(browser, dev);
  const R = { device: dev.name, viewport: `${dev.width}x${dev.height}@${dev.dsf}` };

  await page.goto(URL, { waitUntil: 'load' });
  await sleep(2200); // shoji doors slide + fully hide

  // ---------- ENTRY SCREEN ----------
  await page.screenshot({ path: `${OUT}\\${dev.name}-01-entry.png` });

  const overlaySizes = await page.evaluate(() => {
    const ov = document.getElementById('entry-overlay');
    const shell = document.querySelector('.entry-shell');
    const cta = document.getElementById('entry-start');
    if (!ov || !shell) return null;
    const ovR = ov.getBoundingClientRect(); const shR = shell.getBoundingClientRect();
    const ctaR = cta ? cta.getBoundingClientRect() : null;
    return {
      overlayCS: getComputedStyle(ov).overflow,
      overlayViewport: { w: ovR.width, h: ovR.height },
      shellRect: { top: shR.top, bottom: shR.bottom, height: shR.height },
      ctaRect: ctaR ? { top: ctaR.top, bottom: ctaR.bottom, left: ctaR.left, right: ctaR.right } : null,
      viewportH: window.innerHeight, viewportW: window.innerWidth,
    };
  });
  R.entryOverlay = overlaySizes;
  if (overlaySizes) {
    R.entryScrollTrap = {
      shellExceedsViewport: overlaySizes.shellRect.height > overlaySizes.viewportH,
      ctaClippedTop: overlaySizes.ctaRect && overlaySizes.ctaRect.top < 0,
      ctaClippedBottom: overlaySizes.ctaRect && overlaySizes.ctaRect.bottom > overlaySizes.viewportH,
      ctaPartiallyOffscreen: overlaySizes.ctaRect && (overlaySizes.ctaRect.top < 0 || overlaySizes.ctaRect.bottom > overlaySizes.viewportH),
    };
  }

  const entrySelectors = {
    entryStart: '#entry-start', entryMinus: '#entry-minus', entryPlus: '#entry-plus',
    chip1: '.entry-chip[data-bet="100"]', chip5: '.entry-chip[data-bet="500"]',
    chip20: '.entry-chip[data-bet="2000"]', chipMax: '.entry-chip[data-bet="max"]',
    diffEasy: '.entry-diff-opt[data-diff="easy"]', diffNormal: '.entry-diff-opt[data-diff="normal"]',
    diffHard: '.entry-diff-opt[data-diff="hard"]', skipRow: '#entry-skip-row', entryCine: '#entry-cine',
  };
  const em = await measureAll(page, entrySelectors);
  R.entryMeasures = em;

  R.entryHitTargets = {};
  for (const k of ['entryStart', 'entryMinus', 'entryPlus', 'chip1', 'chip5', 'chip20', 'chipMax', 'diffEasy', 'diffNormal', 'diffHard']) {
    const m = em[k];
    if (m) R.entryHitTargets[k] = { w: +m.w.toFixed(1), h: +m.h.toFixed(1), meets44: m.w >= 44 && m.h >= 44, touchAction: m.touchAction };
  }
  R.entryCtaThumbZonePct = em.entryStart ? +((em.entryStart.cy / dev.height) * 100).toFixed(1) : null;

  // boundary-pair tap matrix: chips (1/5/20/MAX) + diff (easy/normal/hard) — real touchscreen taps at
  // the midpoint between adjacent controls' centers AND at each control's own edge (2px inset), then
  // confirm via computed is-active state which control (if any) actually engaged.
  async function activeDiff() { return page.evaluate(() => { const b = document.querySelector('.entry-diff-opt.is-active'); return b ? b.getAttribute('data-diff') : null; }); }
  async function currentBet() { return page.evaluate(() => (document.getElementById('entry-stake') || {}).textContent || null); }

  const chipOrder = ['chip1', 'chip5', 'chip20', 'chipMax'];
  const boundaryTaps = [];
  for (let i = 0; i < chipOrder.length - 1; i++) {
    const a = em[chipOrder[i]], b = em[chipOrder[i + 1]];
    if (!a || !b) continue;
    const midX = (a.x + a.w + b.x) / 2, midY = a.cy;
    const before = await currentBet();
    await page.touchscreen.tap(midX, midY);
    await sleep(150);
    const after = await currentBet();
    boundaryTaps.push({ pair: `${chipOrder[i]}|${chipOrder[i + 1]}`, midX: +midX.toFixed(1), before, after, changedUnexpectedly: before !== after });
  }
  const diffOrder = ['diffEasy', 'diffNormal', 'diffHard'];
  for (let i = 0; i < diffOrder.length - 1; i++) {
    const a = em[diffOrder[i]], b = em[diffOrder[i + 1]];
    if (!a || !b) continue;
    const midX = (a.x + a.w + b.x) / 2, midY = a.cy;
    const before = await activeDiff();
    await page.touchscreen.tap(midX, midY);
    await sleep(150);
    const after = await activeDiff();
    boundaryTaps.push({ pair: `${diffOrder[i]}|${diffOrder[i + 1]}`, midX: +midX.toFixed(1), before, after, changedUnexpectedly: before === after ? false : null, note: 'diff boundary — some change expected if boundary leans into a segment; flag only if BOTH before/after are null (dead zone) or erratic' });
  }
  // edge taps (2px inset from each chip's own left/right edge) to confirm no adjacent bleed
  for (const k of chipOrder) {
    const m = em[k]; if (!m) continue;
    const before = await currentBet();
    await page.touchscreen.tap(m.x + 2, m.cy);
    await sleep(120);
    const afterLeft = await currentBet();
    await page.touchscreen.tap(m.x + m.w - 2, m.cy);
    await sleep(120);
    const afterRight = await currentBet();
    boundaryTaps.push({ edgeTap: k, before, afterLeftEdge: afterLeft, afterRightEdge: afterRight });
  }
  R.boundaryTaps = boundaryTaps;

  // restore NORMAL difficulty + a known bet before proceeding (defensive; boundary taps above may have
  // nudged state) — real tap on the NORMAL segment + the "1" chip.
  if (em.diffNormal) await page.touchscreen.tap(em.diffNormal.cx, em.diffNormal.cy);
  await sleep(120);
  if (em.chip1) await page.touchscreen.tap(em.chip1.cx, em.chip1.cy);
  await sleep(120);
  await page.screenshot({ path: `${OUT}\\${dev.name}-02-entry-after-boundary-taps.png` });

  // ---------- TAP START DESCENT (real touchscreen) -> first-time profile plays the intro ----------
  const startBtn = em.entryStart;
  if (startBtn) await page.touchscreen.tap(startBtn.cx, startBtn.cy);
  await sleep(900);
  await page.screenshot({ path: `${OUT}\\${dev.name}-03-intro-exterior.png` });

  const introSkip = await measureAll(page, { skip: '#intro-skip' });
  R.introSkipMeasure = introSkip.skip;
  if (introSkip.skip) {
    R.introSkipHitTarget = { w: +introSkip.skip.w.toFixed(1), h: +introSkip.skip.h.toFixed(1), meets44: introSkip.skip.w >= 44 && introSkip.skip.h >= 44 };
    R.introSkipThumbZonePct = +((introSkip.skip.cy / dev.height) * 100).toFixed(1);
  }
  await sleep(2000);
  await page.screenshot({ path: `${OUT}\\${dev.name}-04-intro-mid.png` });

  // tap skip via REAL touchscreen (not click())
  if (introSkip.skip) {
    await page.touchscreen.tap(introSkip.skip.cx, introSkip.skip.cy);
    await sleep(500);
  }
  await page.screenshot({ path: `${OUT}\\${dev.name}-05-after-skip.png` });
  const introGone = await page.evaluate(() => { const e = document.getElementById('intro-overlay'); return !e || e.hidden; });
  R.introDismissedByTap = introGone;

  // ---------- IN-GAME ----------
  // R7: confirming entry auto-starts a round via #btn-action; if intro-skip landed us back in a
  // running round already, keep polling; if idle, tap START RUN.
  const overflow0 = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
  R.gameOverflow = overflow0;
  R.gameHasHorizontalOverflow = overflow0.scrollWidth > overflow0.clientWidth;

  const gameSelectors = {
    actionBtn: '#btn-action', betMinus: '#bet-minus', betPlus: '#bet-plus',
    chip1: '.bet-presets .chip[data-bet="100"]', chip5: '.bet-presets .chip[data-bet="500"]',
    chip20: '.bet-presets .chip[data-bet="2000"]', chipMax: '.bet-presets .chip[data-bet="max"]',
    modeSolo: '#mode-solo', modeWta: '#mode-wta', helpBtn: '#btn-help', soundBtn: '#btn-sound',
    canvas: '#maze', hudMult: '#hud-mult', hudTimer: '#hud-timer', turnStatus: '#turn-status', rail: '#rail',
  };
  let gm = await measureAll(page, gameSelectors);
  R.gameMeasures0 = gm;

  const startTxt = await page.evaluate(() => (document.getElementById('btn-action') || {}).textContent || '');
  R.actionBtnTextAfterIntro = startTxt.trim();
  if (/START RUN/i.test(startTxt) && gm.actionBtn) {
    await page.touchscreen.tap(gm.actionBtn.cx, gm.actionBtn.cy);
    await sleep(600);
    gm = await measureAll(page, gameSelectors);
  }
  await page.screenshot({ path: `${OUT}\\${dev.name}-06-game-active.png` });

  R.hitTargetsGame = {};
  for (const k of ['actionBtn', 'betMinus', 'betPlus', 'chip1', 'chip5', 'chipMax', 'helpBtn', 'soundBtn']) {
    const m = gm[k]; if (m) R.hitTargetsGame[k] = { w: +m.w.toFixed(1), h: +m.h.toFixed(1), meets44: m.w >= 44 && m.h >= 44, meets32: m.w >= 32 && m.h >= 32, touchAction: m.touchAction };
  }
  R.multVsStatusOverlap = rectsOverlap(gm.hudMult, gm.turnStatus);
  R.timerVsStatusOverlap = rectsOverlap(gm.hudTimer, gm.turnStatus);
  R.railDisplayAtMobile = gm.rail ? gm.rail.display : 'MISSING-EL';

  // real touchscreen taps across the tile row; verify state actually transitions (tap, not click)
  let gotHint = false, gotCash = false; const tileTaps = [];
  const canvasBB = gm.canvas;
  for (let i = 0; i < 220 && !(gotHint && gotCash); i++) {
    await sleep(120);
    const t = (await page.evaluate(() => (document.getElementById('btn-action') || {}).textContent || '')).trim();
    if (!gotHint && /TAP A GLOWING/i.test(t)) {
      gotHint = true;
      const rects = await page.evaluate(() => {
        function r(id) { const el = document.getElementById(id); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }
        return { mult: r('hud-mult'), status: r('turn-status'), timer: r('hud-timer') };
      });
      R.activeTurnMultVsStatusOverlap = rectsOverlap(rects.mult, rects.status);
      R.activeTurnTimerVsStatusOverlap = rectsOverlap(rects.timer, rects.status);
      await page.screenshot({ path: `${OUT}\\${dev.name}-07-hint.png` });
      if (canvasBB) await page.screenshot({ path: `${OUT}\\${dev.name}-08-board-crop.png`, clip: { x: canvasBB.x, y: canvasBB.y, width: canvasBB.w, height: canvasBB.h } });
    }
    if (/TAP A GLOWING/i.test(t) && canvasBB) {
      const offsets = [0.15, 0.32, 0.5, 0.68, 0.85];
      const idx = tileTaps.length % offsets.length;
      const tapX = canvasBB.x + canvasBB.w * offsets[idx];
      const tapY = canvasBB.cy;
      const before = await page.evaluate(() => (document.getElementById('btn-action') || {}).textContent.trim());
      await page.touchscreen.tap(tapX, tapY);
      await sleep(260);
      const after = await page.evaluate(() => (document.getElementById('btn-action') || {}).textContent.trim());
      tileTaps.push({ xOffset: offsets[idx], before, after, changed: before !== after });
    } else if (/START RUN|PLAY AGAIN/i.test(t)) {
      const b = (await measureAll(page, { b: '#btn-action' })).b;
      if (b) await page.touchscreen.tap(b.cx, b.cy);
    }
    if (!gotCash && /CASH OUT/i.test(t)) {
      gotCash = true;
      const btn = (await measureAll(page, { b: '#btn-action' })).b;
      R.cashOutBtn = btn ? { w: +btn.w.toFixed(1), h: +btn.h.toFixed(1), cy: +btn.cy.toFixed(1) } : null;
      R.cashOutThumbZonePct = btn ? +((btn.cy / dev.height) * 100).toFixed(1) : null;
      R.cashOutHitTarget = btn ? { meets44: btn.w >= 44 && btn.h >= 44 } : null;
      await page.screenshot({ path: `${OUT}\\${dev.name}-09-cashout.png` });
    }
  }
  R.gotHint = gotHint; R.gotCash = gotCash; R.tileTaps = tileTaps;
  if (gm.actionBtn) R.actionBtnThumbZonePct = +((gm.actionBtn.cy / dev.height) * 100).toFixed(1);

  // cash out (real tap) -> banner -> play again reachability
  const actNow = (await measureAll(page, { b: '#btn-action' })).b;
  if (actNow) {
    const txt = (await page.evaluate(() => (document.getElementById('btn-action') || {}).textContent || '')).trim();
    if (/CASH OUT/i.test(txt)) {
      await page.touchscreen.tap(actNow.cx, actNow.cy);
      await sleep(900);
      await page.screenshot({ path: `${OUT}\\${dev.name}-10-banner.png` });
      const again = (await measureAll(page, { b: '#btn-again' })).b;
      R.playAgainBtn = again ? { w: +again.w.toFixed(1), h: +again.h.toFixed(1) } : null;
      R.playAgainThumbZonePct = again ? +((again.cy / dev.height) * 100).toFixed(1) : null;
      R.playAgainMeets44 = again ? (again.w >= 44 && again.h >= 44) : null;
    }
  }

  // ---------- WTA TAB ----------
  const wtaBtn = (await measureAll(page, { b: '#mode-wta' })).b;
  if (wtaBtn) await page.touchscreen.tap(wtaBtn.cx, wtaBtn.cy);
  await sleep(500);
  await page.screenshot({ path: `${OUT}\\${dev.name}-11-wta-lobby.png` });
  const stakeChips = await page.evaluate(() => Array.from(document.querySelectorAll('.stake-chip')).map(c => { const r = c.getBoundingClientRect(); return { text: c.textContent.trim(), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; }));
  R.stakeChips = stakeChips;
  R.stakeChipsAllMeet32 = stakeChips.every(c => c.w >= 32 && c.h >= 32);
  const lobbyJoin = (await measureAll(page, { b: '#lobby-join' })).b;
  R.lobbyJoin = lobbyJoin ? { w: +lobbyJoin.w.toFixed(1), h: +lobbyJoin.h.toFixed(1), meets44: lobbyJoin.w >= 44 && lobbyJoin.h >= 44 } : null;
  R.lobbyJoinThumbZonePct = lobbyJoin ? +((lobbyJoin.cy / dev.height) * 100).toFixed(1) : null;
  if (lobbyJoin) await page.touchscreen.tap(lobbyJoin.cx, lobbyJoin.cy);
  await sleep(500);
  await page.screenshot({ path: `${OUT}\\${dev.name}-12-wta-joined.png` });

  R.consoleErrors = errors;
  R.requestFailed = reqfails;
  await browser.close();
  return R;
}

// ===================== LIGHT LANDSCAPE PASS (sanity only) =====================
async function runLandscapeSanity(dev) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const { page, errors, reqfails } = await newPage(browser, dev);
  const R = { device: dev.name, viewport: `${dev.width}x${dev.height}@${dev.dsf}` };

  await page.goto(URL, { waitUntil: 'load' });
  await sleep(600);
  await page.keyboard.press('Escape'); // single-Escape driver contract -> idle playable game (clears doors+entry)
  await sleep(700);
  await page.screenshot({ path: `${OUT}\\${dev.name}-01-idle.png` });

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight,
  }));
  R.overflow = overflow;
  R.hasHorizontalOverflow = overflow.scrollWidth > overflow.clientWidth;

  const gm = await measureAll(page, { actionBtn: '#btn-action', canvas: '#maze', rail: '#rail' });
  R.actionBtn = gm.actionBtn ? { w: +gm.actionBtn.w.toFixed(1), h: +gm.actionBtn.h.toFixed(1), cy: +gm.actionBtn.cy.toFixed(1) } : null;
  R.actionBtnThumbZonePct = gm.actionBtn ? +((gm.actionBtn.cy / dev.height) * 100).toFixed(1) : null;

  // start a run, tap a tile once, screenshot mid-round for landscape board legibility
  if (gm.actionBtn) await page.touchscreen.tap(gm.actionBtn.cx, gm.actionBtn.cy);
  await sleep(700);
  await page.screenshot({ path: `${OUT}\\${dev.name}-02-active.png` });
  const canvasBB = (await measureAll(page, { c: '#maze' })).c;
  if (canvasBB) {
    await page.touchscreen.tap(canvasBB.cx, canvasBB.cy);
    await sleep(400);
  }
  await page.screenshot({ path: `${OUT}\\${dev.name}-03-after-tap.png` });

  R.consoleErrors = errors;
  R.requestFailed = reqfails;
  await browser.close();
  return R;
}

// ===================== ENTRY SCREEN (R13 plate) — entry-abyss / entry-hatchroom crop, all 4 combos =====================
// (covered by runFull's -01-entry.png and runLandscapeSanity's -01-idle.png / -02-active.png for the
//  in-game plate; no extra pass needed — screenshots ARE the crop evidence.)

const all = {};
for (const dev of DEVICES) {
  console.log('=== running', dev.name, '===');
  if (dev.name.endsWith('portrait')) {
    all[dev.name] = await runFull(dev);
  } else {
    all[dev.name] = await runLandscapeSanity(dev);
  }
}
fs.writeFileSync(`${OUT}\\mobile-touch-qa-results.json`, JSON.stringify(all, null, 2));
console.log('DONE. Results ->', `${OUT}\\mobile-touch-qa-results.json`);
