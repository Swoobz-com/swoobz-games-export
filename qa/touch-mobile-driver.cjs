'use strict';
/* Mobile Touch QA driver for Swoobz Vending.
   Emulates Pixel 7 (412x915 @2.625, touch) and iPhone 14 Pro (393x852 @3, touch),
   drives the FULL vend flow using touch-only APIs (page.tap / touchscreen), measures
   tap targets, thumb-zone reachability, safe-area, no-horizontal-scroll, marquee jank,
   and captures proof frames prefixed "touch-".
*/
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const DEVICES = [
  { name: 'pixel7', width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, isLandscape: false },
  { name: 'iphone14pro', width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true, isLandscape: false },
];

async function measureBox(page, sel) {
  return page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      x: r.x, y: r.y, w: r.width, h: r.height,
      centerY: r.y + r.height / 2,
      touchAction: cs.touchAction,
      visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none',
    };
  }, sel);
}

async function tapEl(page, sel) {
  // touch-only: real touchscreen down/up at element center (not page.click, not mouse)
  const box = await measureBox(page, sel);
  if (!box) return false;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  await page.touchscreen.tap(cx, cy);
  return true;
}

async function hScroll(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }));
}

async function consoleTracker(page) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('[console.error] ' + m.text()); });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
  return errors;
}

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio'],
  });

  const report = {};

  for (const dev of DEVICES) {
    const page = await browser.newPage();
    const errors = await consoleTracker(page);
    await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
    await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.deviceScaleFactor, isMobile: dev.isMobile, hasTouch: dev.hasTouch, isLandscape: false });
    await page.goto(BASE, { waitUntil: 'load' });
    await wait(700);

    const shot = (name, full) => page.screenshot({ path: path.join(OUT, `touch-${dev.name}-${name}.png`), fullPage: !!full });

    const devReport = { device: dev.name, viewport: `${dev.width}x${dev.height}`, errors: [] };

    // ---- horizontal scroll check ----
    devReport.hScrollPortrait = await hScroll(page);
    await shot('01-idle', true);

    // ---- control column position: verify it dropped BELOW the glass (single column) ----
    const layout = await page.evaluate(() => {
      const glass = document.querySelector('.glass').getBoundingClientRect();
      const control = document.querySelector('.control').getBoundingClientRect();
      const pushFlap = document.querySelector('.push-flap').getBoundingClientRect();
      return {
        glassBottom: glass.bottom, controlTop: control.top, controlBottom: control.bottom,
        controlWidth: control.width, glassWidth: glass.width,
        pushFlapTop: pushFlap.top, pushFlapBottom: pushFlap.bottom,
      };
    });
    devReport.layout = layout;

    // ---- tap target sizes (measure BEFORE any interaction changes state) ----
    const targets = {};
    for (const sel of ['#btn-sound', '[data-key="A"]', '[data-key="1"]', '[data-key="2"]', '[data-key="3"]', '[data-key="OK"]', '[data-key="CLR"]', '.legend-row', '#push-flap', '#hatch', '#collection-btn', '.pack']) {
      targets[sel] = await measureBox(page, sel);
    }
    devReport.targets = targets;

    // ---- thumb-zone: which CTAs are vertically reachable (30-90% of viewport height)? ----
    const vh = dev.height;
    const thumbZone = {};
    for (const [label, sel] of [['keypadOK', '[data-key="OK"]'], ['legendRow', '.legend-row'], ['pushFlap', '#push-flap'], ['collectionBtn', '#collection-btn'], ['pack', '.pack']]) {
      const b = targets[sel] || (await measureBox(page, sel));
      if (!b) { thumbZone[label] = null; continue; }
      const pct = b.centerY / vh;
      thumbZone[label] = { centerY: b.centerY, pctOfViewport: Math.round(pct * 1000) / 1000, inZone: pct >= 0.30 && pct <= 0.90 };
    }
    devReport.thumbZone = thumbZone;

    // ---- safe-area padding on #app ----
    devReport.safeArea = await page.evaluate(() => {
      const cs = getComputedStyle(document.getElementById('app'));
      return { paddingBottom: cs.paddingBottom };
    });

    // ---- touch-action presence on key interactive elements ----
    devReport.touchAction = {};
    for (const sel of ['[data-key="OK"]', '.legend-row', '#push-flap', '#collection-btn', '.pack']) {
      const b = targets[sel];
      devReport.touchAction[sel] = b ? b.touchAction : null;
    }

    // ================= FULL VEND FLOW BY TOUCH ONLY =================
    // Path A: select via GLASS tap (tap a .pack directly)
    const packTapOk = await tapEl(page, '.pack');
    await wait(200);
    const afterPackTap = await page.evaluate(() => {
      const sel = document.querySelector('.pack.is-selected');
      return { selected: !!sel, miniText: document.getElementById('mini-text').textContent.trim() };
    });
    devReport.pathA_glassTapSelect = { tapDispatched: packTapOk, ...afterPackTap };
    await shot('02-glass-tap-selected', true);

    // clear selection via touch on CLR
    await tapEl(page, '[data-key="CLR"]');
    await wait(150);

    // Path B: select via LEGEND row tap (A3 = index 2, tap-only)
    const legendRows = await page.$$('.legend-row');
    devReport.legendRowCount = legendRows.length;
    let legendTapOk = false;
    if (legendRows.length >= 3) {
      const box = await legendRows[2].boundingBox();
      if (box) { await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); legendTapOk = true; }
    }
    await wait(200);
    const afterLegendTap = await page.evaluate(() => ({
      miniText: document.getElementById('mini-text').textContent.trim(),
      selected: !!document.querySelector('.pack.is-selected'),
    }));
    devReport.pathB_legendTapSelect = { tapDispatched: legendTapOk, ...afterLegendTap };
    await shot('03-legend-tap-selected', true);

    // vend via touch tap on OK key
    const okBoxPre = await measureBox(page, '[data-key="OK"]');
    const okTapOk = await tapEl(page, '[data-key="OK"]');
    devReport.vendTap = { tapDispatched: okTapOk, box: okBoxPre };

    await wait(600);
    await shot('04-coil-spin', true);
    await wait(1450); // ~2050ms after OK -> chute lit
    await shot('05-chute-lit', true);

    const chuteState = await page.evaluate(() => ({
      hatchLit: document.getElementById('hatch').classList.contains('is-lit'),
      state: window.__svState ? window.__svState() : 'n/a',
    }));
    devReport.chuteState = chuteState;

    // claim via touch tap on push-flap (or hatch)
    const flapBoxPre = await measureBox(page, '#push-flap');
    const flapTapOk = await tapEl(page, '#push-flap');
    devReport.claimTap = { tapDispatched: flapTapOk, box: flapBoxPre };
    await wait(1000);
    await shot('06-flap-open', false);
    await wait(1900);
    await shot('07-reveal', false);

    const revealState = await page.evaluate(() => {
      const claimAll = document.getElementById('claim-all');
      return { claimAllVisible: claimAll && !claimAll.hidden, claimAllBox: claimAll ? claimAll.getBoundingClientRect() : null };
    });
    devReport.revealState = revealState;

    // claim all via touch
    const claimAllTapOk = await tapEl(page, '#claim-all');
    devReport.claimAllTap = { tapDispatched: claimAllTapOk };
    await wait(500);
    await shot('08-post-claim-all', true);

    // open collection drawer via touch
    const collBtnTapOk = await tapEl(page, '#collection-btn');
    devReport.collectionBtnTap = { tapDispatched: collBtnTapOk };
    await wait(450);
    await shot('09-collection-drawer', true);
    const drawerState = await page.evaluate(() => {
      const d = document.getElementById('drawer-overlay');
      const count = document.getElementById('collection-count').textContent.trim();
      return { drawerOpen: d && !d.hidden, collectionCount: count };
    });
    devReport.drawerState = drawerState;

    // close drawer via touch
    await tapEl(page, '#drawer-close');
    await wait(200);

    // ---- sound toggle tap target + touch response ----
    const soundBoxPre = await measureBox(page, '#btn-sound');
    const soundBefore = await page.evaluate(() => document.getElementById('btn-sound').getAttribute('aria-pressed'));
    await tapEl(page, '#btn-sound');
    await wait(150);
    const soundAfter = await page.evaluate(() => document.getElementById('btn-sound').getAttribute('aria-pressed'));
    devReport.soundToggleTap = { box: soundBoxPre, before: soundBefore, after: soundAfter, toggled: soundBefore !== soundAfter };

    // ================= LANDSCAPE SANITY =================
    await page.setViewport({ width: dev.height, height: dev.width, deviceScaleFactor: dev.deviceScaleFactor, isMobile: dev.isMobile, hasTouch: dev.hasTouch, isLandscape: true });
    await page.reload({ waitUntil: 'load' });
    await wait(600);
    devReport.hScrollLandscape = await hScroll(page);
    await shot('10-landscape', true);
    const landscapeLayout = await page.evaluate(() => {
      const app = document.getElementById('app').getBoundingClientRect();
      const push = document.querySelector('.push-flap');
      const pushR = push ? push.getBoundingClientRect() : null;
      return {
        appHeight: app.height, viewportHeight: window.innerHeight,
        appOverflowsViewport: app.height > window.innerHeight,
        pushFlapVisible: pushR ? (pushR.top >= 0 && pushR.bottom <= window.innerHeight) : null,
      };
    });
    devReport.landscapeLayout = landscapeLayout;
    // restore portrait for marquee test
    await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.deviceScaleFactor, isMobile: dev.isMobile, hasTouch: dev.hasTouch, isLandscape: false });
    await page.reload({ waitUntil: 'load' });
    await wait(500);

    // ================= MARQUEE PERF (CDP CPU throttle) =================
    const client = await page.target().createCDPSession();
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => new Promise((resolve) => {
      let frames = 0;
      const start = performance.now();
      function tick(t) {
        frames++;
        if (t - start < 1000) requestAnimationFrame(tick);
        else { window.__fpsResult = { frames, elapsed: t - start }; resolve(); }
      }
      requestAnimationFrame(tick);
    }));
    const fpsResult = await page.evaluate(() => window.__fpsResult);
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    devReport.marqueePerf = { ...fpsResult, approxFps: fpsResult ? Math.round((fpsResult.frames / fpsResult.elapsed) * 1000) : null };

    // marquee CSS sanity (transform-based, not layout-based -> cheap)
    devReport.marqueeCss = await page.evaluate(() => {
      const el = document.getElementById('marquee-track');
      const cs = getComputedStyle(el);
      return { animationName: cs.animationName, animationDuration: cs.animationDuration, willChange: cs.willChange };
    });

    // ---- text legibility: smallest font sizes on critical UI ----
    devReport.fontSizes = await page.evaluate(() => {
      const grab = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).fontSize : null; };
      return {
        marqueeSeg: grab('.marquee-seg'),
        miniText: grab('.mini-text'),
        keyLabel: grab('.key'),
        legendRow: grab('.legend-row'),
        packName: grab('.pack-name'),
        pushLabel: grab('.push-label'),
      };
    });

    devReport.errors = errors;
    report[dev.name] = devReport;
    await page.close();
  }

  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

run().catch((e) => { console.error('DRIVER_FAIL', e && e.stack ? e.stack : e); process.exit(1); });
