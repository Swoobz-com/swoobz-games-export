// [RERECORD COPY of qa/mobile16b-run.mjs — port-adjusted ONLY (8178 -> 8393, my server for this
// session; original qa/mobile16b-run.mjs is untouched). Writes to the SAME frames-verify dir + the
// same mobile16b-results.json companion file, per the task's re-record mandate.]
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME = String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`;
const FRAMES = String.raw`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\maze-runner\qa\frames-verify`;
const URL = 'http://127.0.0.1:8393';

const DEVICES = [
  { name: 'pixel7', width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  { name: 'iphone14pro', width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
];

function log(...a) { console.log(...a); }

async function measureEl(page, sel) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      x: r.x, y: r.y, w: r.width, h: r.height,
      cx: r.x + r.width / 2, cy: r.y + r.height / 2,
      touchAction: cs.touchAction, display: cs.display, visibility: cs.visibility,
      disabled: el.disabled ?? null, hidden: el.hidden ?? null,
    };
  }, sel);
}

async function run(dev) {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.deviceScaleFactor, isMobile: dev.isMobile, hasTouch: dev.hasTouch });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });

  const R = { device: dev.name, viewport: `${dev.width}x${dev.height}@${dev.deviceScaleFactor}` };

  // ===== (a) FIRST LOAD + HELP MODAL + DISMISS BY TAP =====
  await page.goto(URL, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 700));
  const helpModalState1 = await page.evaluate(() => {
    const m = document.getElementById('help-modal');
    return m ? { hidden: m.hidden, display: getComputedStyle(m).display } : null;
  });
  R.helpModalAutoOpened = helpModalState1 && !helpModalState1.hidden;
  await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-01-help-open.png` });

  // dismiss by TAP (touchscreen) on the close button, not click()
  const closeBB = await measureEl(page, '#help-close');
  R.helpCloseBtn = closeBB;
  if (closeBB) {
    R.helpCloseHitTarget = { w: closeBB.w, h: closeBB.h, meets44: closeBB.w >= 44 && closeBB.h >= 44 };
    await page.touchscreen.tap(closeBB.cx, closeBB.cy);
  }
  await new Promise(r => setTimeout(r, 300));
  const helpModalState2 = await page.evaluate(() => {
    const m = document.getElementById('help-modal');
    return m ? m.hidden : null;
  });
  R.helpDismissedByTap = helpModalState2 === true;
  await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-02-help-dismissed.png` });

  // overflow check
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  R.overflow = overflow;
  R.hasHorizontalOverflow = overflow.scrollWidth > overflow.clientWidth;

  // ===== check hit targets on lobby chassis controls =====
  const selectors = {
    actionBtn: '#btn-action',
    betMinus: '#bet-minus',
    betPlus: '#bet-plus',
    betChip1: '.bet-presets .chip[data-bet="100"]',
    betChipMax: '.bet-presets .chip[data-bet="max"]',
    modeSolo: '#mode-solo',
    modeWta: '#mode-wta',
    helpBtn: '#btn-help',
    soundBtn: '#btn-sound',
    stage: '#stage',
    canvas: '#maze',
    hudMult: '#hud-mult',
    hudTimer: '#hud-timer',
    turnStatus: '#turn-status',
  };
  const measures = {};
  for (const [k, sel] of Object.entries(selectors)) measures[k] = await measureEl(page, sel);
  R.measures = measures;

  // hit-target audit (44x44 CSS px min) for CTA-class controls
  const ctaKeys = ['actionBtn', 'betMinus', 'betPlus', 'betChip1', 'betChipMax', 'helpBtn', 'soundBtn'];
  R.hitTargets = {};
  for (const k of ctaKeys) {
    const m = measures[k];
    if (m) R.hitTargets[k] = { w: m.w, h: m.h, meets44: m.w >= 44 && m.h >= 44, meets32: m.w >= 32 && m.h >= 32 };
  }

  // (d) status pill row check: hud-mult/hud-timer vs turn-status overlap
  function rectsOverlap(a, b) {
    if (!a || !b) return null;
    return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  }
  R.multVsStatusOverlap = rectsOverlap(measures.hudMult, measures.turnStatus);
  R.timerVsStatusOverlap = rectsOverlap(measures.hudTimer, measures.turnStatus);

  // ===== (b) START A RUN BY TAPPING =====
  if (measures.actionBtn) await page.touchscreen.tap(measures.actionBtn.cx, measures.actionBtn.cy);
  await new Promise(r => setTimeout(r, 700));
  await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-03-afterstart.png` });

  // poll turn-status appears (whose turn), then wait for hint/cash text and tap tiles via touchscreen
  let gotHint = false, gotCash = false, ticks = 0;
  const canvasBB = await measureEl(page, '#maze');
  const tileTaps = [];
  for (let i = 0; i < 260 && !(gotHint && gotCash); i++) {
    await new Promise(r => setTimeout(r, 120));
    const t = await page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
    if (!gotHint && /TAP A GLOWING/i.test(t)) {
      gotHint = true;
      // capture status pill vs HUD overlap DURING an active turn (this is when it matters most)
      const rects = await page.evaluate(() => {
        function r(id) { const el = document.getElementById(id); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }
        return { mult: r('hud-mult'), status: r('turn-status'), timer: r('hud-timer') };
      });
      R.activeTurnRects = rects;
      R.activeTurnMultVsStatusOverlap = rectsOverlap(rects.mult, rects.status);
      R.activeTurnTimerVsStatusOverlap = rectsOverlap(rects.timer, rects.status);
      await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-04-hint.png` });
    }
    if (/TAP A GLOWING/i.test(t) && canvasBB) {
      // tap in the active tile-row band; probe several x offsets across the canvas width to test hit accuracy
      const offsets = [0.15, 0.32, 0.5, 0.68, 0.85];
      const idx = tileTaps.length % offsets.length;
      const tapX = canvasBB.x + canvasBB.w * offsets[idx];
      const tapY = canvasBB.cy; // active row band approx mid-canvas
      const before = await page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
      await page.touchscreen.tap(tapX, tapY);
      await new Promise(r => setTimeout(r, 260));
      const after = await page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
      tileTaps.push({ x: offsets[idx], before, after, changed: before !== after });
    } else if (/START RUN|PLAY AGAIN/i.test(t)) {
      const b = await measureEl(page, '#btn-action');
      if (b) await page.touchscreen.tap(b.cx, b.cy);
    }
    if (!gotCash && /CASH OUT/i.test(t)) {
      gotCash = true;
      const btn = await measureEl(page, '#btn-action');
      R.cashOutBtn = btn;
      R.cashOutThumbZonePct = ((btn.cy / dev.height) * 100).toFixed(1);
      R.cashOutHitTarget = { w: btn.w, h: btn.h, meets44: btn.w >= 44 && btn.h >= 44 };
      await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-05-cashout.png` });
    }
    ticks++;
  }
  R.gotHint = gotHint;
  R.gotCash = gotCash;
  R.ticks = ticks;
  R.tileTaps = tileTaps;

  // thumb-zone for action button whatever state it ends in
  if (measures.actionBtn) R.actionBtnThumbZonePct = ((measures.actionBtn.cy / dev.height) * 100).toFixed(1);

  // (c) capture a zoomed crop around the active tile row for label-collision inspection
  if (canvasBB) {
    await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-06-labels-fullboard.png`, clip: { x: canvasBB.x, y: canvasBB.y, width: canvasBB.w, height: canvasBB.h } });
  }

  // actually cash out now to see full loop + banner (tap)
  const actBtn2 = await measureEl(page, '#btn-action');
  if (actBtn2) {
    const txt = await page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
    if (/CASH OUT/i.test(txt)) {
      await page.touchscreen.tap(actBtn2.cx, actBtn2.cy);
      await new Promise(r => setTimeout(r, 900));
      await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-07-banner.png` });
      const again = await measureEl(page, '#btn-again');
      R.playAgainBtn = again;
      if (again) R.playAgainThumbZonePct = ((again.cy / dev.height) * 100).toFixed(1);
    }
  }

  // ===== (f) WTA lobby: stake chips + coachmark + join + spin =====
  const wtaBtn = await measureEl(page, '#mode-wta');
  if (wtaBtn) await page.touchscreen.tap(wtaBtn.cx, wtaBtn.cy);
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-08-wta-lobby.png` });

  const coachmark = await measureEl(page, '#lobby-coachmark');
  R.coachmark = coachmark;

  const stakeChips = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('.stake-chip')).map(c => {
      const r = c.getBoundingClientRect();
      return { text: c.textContent.trim(), w: r.width, h: r.height, x: r.x, y: r.y };
    });
  });
  R.stakeChips = stakeChips;
  R.stakeChipsAllMeet32 = stakeChips.every(c => c.w >= 32 && c.h >= 32);

  // tap a stake chip
  const stakeEl = await page.$('.stake-chip[data-op="50"]');
  if (stakeEl) {
    const bb = await stakeEl.boundingBox();
    await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await new Promise(r => setTimeout(r, 250));
  }

  const lobbyJoin = await measureEl(page, '#lobby-join');
  R.lobbyJoin = lobbyJoin;
  if (lobbyJoin) {
    R.lobbyJoinThumbZonePct = ((lobbyJoin.cy / dev.height) * 100).toFixed(1);
    R.lobbyJoinHitTarget = { w: lobbyJoin.w, h: lobbyJoin.h, meets44: lobbyJoin.w >= 44 && lobbyJoin.h >= 44 };
    await page.touchscreen.tap(lobbyJoin.cx, lobbyJoin.cy);
  }
  await new Promise(r => setTimeout(r, 400));
  await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-09-wta-joined.png` });

  // poll for spin resolution up to ~6s
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 150));
    const lobbyHidden = await page.evaluate(() => document.getElementById('lobby')?.hidden);
    if (lobbyHidden) break;
  }
  await page.screenshot({ path: `${FRAMES}\\mobile16b-${dev.name}-10-wta-spin-or-active.png` });

  // ===== (g) LANDSCAPE SANITY (only once, on pixel7 device profile 915x412) =====
  if (dev.name === 'pixel7') {
    await page.setViewport({ width: 915, height: 412, deviceScaleFactor: dev.deviceScaleFactor, isMobile: true, hasTouch: true });
    await new Promise(r => setTimeout(r, 400));
    await page.screenshot({ path: `${FRAMES}\\mobile16b-landscape-915x412.png` });
    const landscapeOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
    }));
    R.landscapeOverflow = landscapeOverflow;
    const landscapeAction = await measureEl(page, '#btn-action');
    R.landscapeActionBtn = landscapeAction;
  }

  R.consoleErrors = errors;
  await browser.close();
  return R;
}

const all = {};
for (const dev of DEVICES) {
  log('=== running', dev.name, '===');
  all[dev.name] = await run(dev);
}
fs.writeFileSync(String.raw`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\maze-runner\qa\mobile16b-results.json`, JSON.stringify(all, null, 2));
log('DONE. Results written to mobile16b-results.json');
