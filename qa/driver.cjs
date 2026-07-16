'use strict';
/* QA capture driver for Swoobz Vending. Uses puppeteer-core + installed Chrome.
   Serves from the QA static server on 127.0.0.1:8311 (started separately). */
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio']
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('[console.error] ' + m.text()); });
  page.on('pageerror', (e) => { errors.push('[pageerror] ' + e.message); });
  page.on('requestfailed', (r) => { errors.push('[requestfailed] ' + r.url() + ' ' + (r.failure() && r.failure().errorText)); });

  const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) el.click(); return !!el; }, sel);
  const stateOf = () => page.evaluate(() => (window.__svState ? window.__svState() : 'n/a'));
  const shot = (name, full) => page.screenshot({ path: path.join(OUT, name), fullPage: !!full });

  // start from an empty collection so the drawer frame is deterministic
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });

  // ---------------- DESKTOP 1280x800 ----------------
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(700); // let one marquee cycle progress + sheen settle

  // (a) idle
  await shot('a-idle-desktop.png', true);

  // (b) A2 selected via keypad (A then 2) -> mini screen shows code + cyan ring
  await click('[data-key="A"]');
  await wait(160);
  await click('[data-key="2"]');
  await wait(320);
  await shot('b-a2-selected.png', true);

  // vend
  await click('[data-key="OK"]');

  // (c) mid-vend: coil spinning + pack tipping (~600ms), then falling (~1400ms)
  await wait(600);
  await shot('c1-coil-spin.png', true);
  await wait(800); // ~1400ms after OK -> drop in progress
  await shot('c2-drop.png', true);

  // (d) pack glowing in the lit hatch (chute state ~2000ms after OK)
  await wait(750); // ~2150ms after OK
  await shot('d-hatch-glow.png', true);

  // claim: push the flap
  const flapOk = await click('#push-flap');

  // (e) 3-card reveal fanned open (allow flap swing + pack-to-center + tear + staggered flips)
  await wait(2900);
  await shot('e-reveal.png', false);

  // (f) claim all -> collection drawer
  await click('#claim-all');
  await wait(400);
  await click('#collection-btn');
  await wait(450);
  await shot('f-collection.png', false);
  await click('#drawer-close');
  await wait(200);

  // ---------------- MOBILE 412x915 ----------------
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(600);
  await shot('g1-mobile-idle.png', true);

  // mobile reveal: select via legend sticker (A3), vend, claim
  await click('.legend-row[data-index="2"]');
  await wait(240);
  await click('[data-key="OK"]');
  await wait(2050);       // reach chute
  await click('#push-flap');
  await wait(2900);       // reveal fully open
  await shot('g2-mobile-reveal.png', false);

  // measure tap-target sizes for the report
  const sizes = await page.evaluate(() => {
    const out = {};
    const grab = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
    out.key = grab('.keypad .key');
    out.legendRow = grab('.legend-row');
    out.collBtn = grab('.collection-btn');
    out.claimAll = grab('#claim-all');
    return out;
  });

  await browser.close();
  console.log('TAP_SIZES ' + JSON.stringify(sizes));
  console.log('FLAP_CLICK ' + flapOk);
  console.log('CONSOLE_ERRORS ' + errors.length);
  errors.forEach((e) => console.log('  ' + e));
}

run().catch((e) => { console.error('DRIVER_FAIL', e); process.exit(1); });
