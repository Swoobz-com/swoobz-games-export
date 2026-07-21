import puppeteer from 'puppeteer-core';
import fs from 'fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const FRAMES = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\maze-runner\\qa\\frames-assess';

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
      disabled: el.disabled ?? null,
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

  await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 500));

  const results = { device: dev.name, viewport: `${dev.width}x${dev.height}@${dev.deviceScaleFactor}` };

  // ---- Frame 1: first paint / lobby (solo mode default) ----
  await page.screenshot({ path: `${FRAMES}\\mobile-${dev.name}-01-firstpaint.png` });

  // Check for horizontal scroll / overflow
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyOverflowX: getComputedStyle(document.body).overflowX,
  }));
  results.overflow = overflow;

  // rail visibility (should be display:none per media query at <=720)
  const railDisplay = await page.evaluate(() => {
    const el = document.getElementById('rail');
    return el ? getComputedStyle(el).display : 'MISSING';
  });
  results.railDisplay = railDisplay;

  // ---- measure key controls ----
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
  };
  const measures = {};
  for (const [k, sel] of Object.entries(selectors)) {
    measures[k] = await measureEl(page, sel);
  }
  results.measures = measures;

  // thumb zone check for action button (primary CTA)
  if (measures.actionBtn) {
    const pct = (measures.actionBtn.cy / dev.height) * 100;
    results.actionBtnThumbZonePct = pct.toFixed(1);
  }

  // START RUN via real touchscreen tap
  if (measures.actionBtn) {
    await page.touchscreen.tap(measures.actionBtn.cx, measures.actionBtn.cy);
  }
  await new Promise(r => setTimeout(r, 600));
  await page.screenshot({ path: `${FRAMES}\\mobile-${dev.name}-02-afterstart.png` });

  // poll for "your turn" hint / tile board, tap tiles via touchscreen
  let gotHint = false, gotCash = false, ticks = 0;
  const canvasBB = await measureEl(page, '#maze');
  for (let i = 0; i < 220 && !(gotHint && gotCash); i++) {
    await new Promise(r => setTimeout(r, 130));
    const t = await page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
    if (!gotHint && /TAP A GLOWING/i.test(t)) {
      gotHint = true;
      await page.screenshot({ path: `${FRAMES}\\mobile-${dev.name}-03-hint.png` });
    }
    if (!gotCash && /CASH OUT/i.test(t)) {
      gotCash = true;
      const btn = await measureEl(page, '#btn-action');
      results.cashOutBtn = btn;
      if (btn) results.cashOutThumbZonePct = ((btn.cy / dev.height) * 100).toFixed(1);
      await page.screenshot({ path: `${FRAMES}\\mobile-${dev.name}-04-cashout.png` });
    }
    if (/TAP A GLOWING/i.test(t) && canvasBB) {
      // real touchscreen tap at center of canvas (tile hit-test)
      await page.touchscreen.tap(canvasBB.cx, canvasBB.cy);
    } else if (/START RUN|PLAY AGAIN/i.test(t)) {
      const b = await measureEl(page, '#btn-action');
      if (b) await page.touchscreen.tap(b.cx, b.cy);
    }
    ticks++;
  }
  results.gotHint = gotHint;
  results.gotCash = gotCash;
  results.ticks = ticks;

  // banner / play-again reachability if banner visible
  const bannerVisible = await page.evaluate(() => {
    const b = document.getElementById('banner');
    return b ? !b.hidden : false;
  });
  if (bannerVisible) {
    const again = await measureEl(page, '#btn-again');
    results.bannerAgain = again;
    await page.screenshot({ path: `${FRAMES}\\mobile-${dev.name}-05-banner.png` });
  }

  // ---- WTA lobby ----
  const wtaBtn = await measureEl(page, '#mode-wta');
  if (wtaBtn) await page.touchscreen.tap(wtaBtn.cx, wtaBtn.cy);
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ path: `${FRAMES}\\mobile-${dev.name}-06-wta-lobby.png` });
  const lobbyJoin = await measureEl(page, '#lobby-join');
  results.lobbyJoin = lobbyJoin;
  if (lobbyJoin) results.lobbyJoinThumbZonePct = ((lobbyJoin.cy / dev.height) * 100).toFixed(1);
  const stakeChip = await measureEl(page, '.stake-chip');
  results.stakeChip = stakeChip;

  // tap join, wait for spin
  if (lobbyJoin) await page.touchscreen.tap(lobbyJoin.cx, lobbyJoin.cy);
  await new Promise(r => setTimeout(r, 300));
  await page.screenshot({ path: `${FRAMES}\\mobile-${dev.name}-07-wta-joined.png` });

  results.consoleErrors = errors;
  await browser.close();
  return results;
}

const all = {};
for (const dev of DEVICES) {
  log('=== running', dev.name, '===');
  all[dev.name] = await run(dev);
}
fs.writeFileSync('mobile-audit-results.json', JSON.stringify(all, null, 2));
log(JSON.stringify(all, null, 2));
