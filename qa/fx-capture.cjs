'use strict';
/* FIX ROUND F1 live capture — puppeteer-core + installed Chrome, QA server on 8311.
   Usage: node fx-capture.cjs [tag]   (tag defaults to 'fx') */
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');
const TAG = process.argv[2] || 'fx';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio']
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('[console.error] ' + m.text()); });
  page.on('pageerror', (e) => { errors.push('[pageerror] ' + e.message); });
  page.on('requestfailed', (r) => { errors.push('[requestfailed] ' + r.url() + ' ' + (r.failure() && r.failure().errorText)); });

  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) el.click(); return !!el; }, sel);
  const evalp = (fn, ...a) => page.evaluate(fn, ...a);
  const stateOf = () => page.evaluate(() => (window.__svState ? window.__svState() : 'n/a'));
  const shot = (name, full) => page.screenshot({ path: path.join(OUT, TAG + '-' + name), fullPage: !!full });
  const clip = (name, c) => page.screenshot({ path: path.join(OUT, TAG + '-' + name), clip: c });

  // ================= DESKTOP 1280x800 =================
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(750);

  await shot('01-idle.png', false);                 // stage presence, shelves, packs, coils, header
  const foldD = await page.evaluate(() => {
    const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    return { vh: window.innerHeight, machineBottom: Math.round(document.querySelector('.machine').getBoundingClientRect().bottom), undertray: g('.undertray'), collection: g('#collection-btn') };
  });
  console.log('FOLD_DESKTOP ' + JSON.stringify(foldD));
  // shelf crop for pack/coil/mythic read (machine glass box)
  const glassBox = await page.evaluate(() => { const r = document.querySelector('.glass').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }; });
  await clip('02-shelf-crop.png', glassBox);

  // --- A2 SIGNAL vend first, to verify the falling pack is SOLID (not a ghost) with a visible pack ---
  await click('.legend-row[data-index="1"]'); await wait(220);
  await click('[data-key="OK"]');
  await wait(1250);  await clip('07b-signal-drop-crop.png', glassBox);   // mid-drop: solid, in front of B/C
  await wait(1000);  // reach chute
  await click('#push-flap'); await wait(2600);
  await click('#claim-all'); await wait(500);

  // select A3 MYTHIC via keypad
  await click('[data-key="A"]'); await wait(140);
  await click('[data-key="3"]'); await wait(320);
  await shot('03-a3-selected.png', false);
  await clip('04-a3-pack-crop.png', { x: glassBox.x, y: glassBox.y, width: glassBox.width, height: 200 });

  // vend -> capture coil spin + drop densely
  await click('[data-key="OK"]');
  await wait(300);  await clip('05-coil-spin.png', { x: glassBox.x, y: glassBox.y, width: glassBox.width, height: 260 });
  await wait(400);  await shot('06-coil-tip.png', false);
  await wait(500);  await shot('07-drop.png', false);           // ~1200ms: falling pack should be SOLID, in front of B/C
  await wait(300);  await clip('08-drop-crop.png', glassBox);
  await wait(500);  await shot('09-hatch.png', false);          // ~2000ms: chute lit + MYTHIC pack waiting
  // control-column crop to read the waiting MYTHIC pack in the hatch
  const ctlBox = await page.evaluate(() => { const r = document.querySelector('.control').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }; });
  await clip('10-hatch-crop.png', ctlBox);
  console.log('state@hatch=' + await stateOf());

  // claim -> reveal (MYTHIC escalation, themed glyphs, centered)
  await click('#push-flap');
  await wait(2600);
  await shot('11-reveal-mythic.png', false);
  console.log('state@reveal=' + await stateOf());

  // claim all, return to idle
  await click('#claim-all'); await wait(500);

  // info modal
  await evalp(() => window.__sv && window.__sv.openInfo());
  await wait(400);
  await shot('12-info.png', false);

  // close info, energy-zero state
  await page.keyboard.press('Escape'); await wait(200);
  await evalp(() => window.__sv && window.__sv.setEnergy(0));
  await wait(300);
  await click('[data-key="A"]'); await wait(120);
  await click('[data-key="1"]'); await wait(260);
  await shot('13-energy-zero.png', false);
  const tray = await page.evaluate(() => { const r = document.querySelector('.undertray').getBoundingClientRect(); return { x: 0, y: Math.round(r.y) - 6, width: 1280, height: Math.round(r.height) + 12 }; });
  await clip('14-energy-zero-tray.png', tray);

  // ================= MOBILE 412x915 (Pixel 7-ish) =================
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(650);
  await shot('20-mobile-412-idle-viewport.png', false);   // viewport-only: PUSH+hatch+collection must be visible
  // report where key landmarks sit vs the fold
  const fold412 = await page.evaluate(() => {
    const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    return { vh: window.innerHeight, push: g('#push-flap'), hatch: g('#hatch'), collection: g('#collection-btn') };
  });
  console.log('FOLD_412 ' + JSON.stringify(fold412));

  // ================= MOBILE 393x852 (iPhone 14 Pro) =================
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(650);
  await shot('21-mobile-393-idle-viewport.png', false);
  const fold393 = await page.evaluate(() => {
    const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    return { vh: window.innerHeight, push: g('#push-flap'), hatch: g('#hatch'), collection: g('#collection-btn') };
  });
  console.log('FOLD_393 ' + JSON.stringify(fold393));

  // ================= LANDSCAPE 915x412 =================
  await page.setViewport({ width: 915, height: 412, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(650);
  await shot('22-landscape-915-viewport.png', false);
  const foldLand = await page.evaluate(() => {
    const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    return { vh: window.innerHeight, push: g('#push-flap'), hatch: g('#hatch'), collection: g('#collection-btn') };
  });
  console.log('FOLD_LAND ' + JSON.stringify(foldLand));

  // ================= touch-action + min-size audit =================
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(400);
  const audit = await page.evaluate(() => {
    const sels = ['.key', '.legend-row', '.pack', '#push-flap', '#hatch', '#collection-btn', '#btn-sound', '#btn-info', '.claim-all', '.drawer-close'];
    const out = {};
    sels.forEach((s) => {
      const e = document.querySelector(s);
      if (!e) { out[s] = 'missing'; return; }
      const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
      out[s] = { touchAction: cs.touchAction, w: Math.round(r.width), h: Math.round(r.height) };
    });
    out.miniTextPx = getComputedStyle(document.querySelector('.mini-text')).fontSize;
    return out;
  });
  console.log('AUDIT ' + JSON.stringify(audit));

  await browser.close();
  console.log('CONSOLE_ERRORS ' + errors.length);
  errors.forEach((e) => console.log('  ' + e));
}
run().catch((e) => { console.error('FX_FAIL', e); process.exit(1); });
