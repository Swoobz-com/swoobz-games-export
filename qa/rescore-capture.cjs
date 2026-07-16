'use strict';
/* Artotty RE-SCORE PASS — own live frames, desktop 1280x800 @1.5, dense vend sequence.
   Judges the F1 fix round. Saves to qa/frames with prefix rescore-. Server already on 8311. */
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/?dev=1';
const OUT = path.resolve(__dirname, 'frames');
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
  const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) { el.click(); return true; } return false; }, sel);
  const evalp = (fn, ...a) => page.evaluate(fn, ...a);
  const stateOf = () => page.evaluate(() => (window.__svState ? window.__svState() : 'n/a'));
  const shot = (name) => page.screenshot({ path: path.join(OUT, 'rescore-' + name) });
  const box = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y)), width: Math.round(r.width), height: Math.round(r.height) }; }, sel);
  const clip = async (name, sel) => { const c = await box(sel); if (c && c.width > 0 && c.height > 0) await page.screenshot({ path: path.join(OUT, 'rescore-' + name), clip: c }); return c; };

  // desktop 1280x800 @1.5
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1.5 });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(900);

  // ---------- IDLE ----------
  await shot('01-idle-full.png');
  await clip('02-idle-glass-crop.png', '.glass');
  await clip('03-idle-lowerthird-crop.png', '.machine-foot');
  await clip('04-idle-control-crop.png', '.control');
  await clip('05-idle-header-crop.png', '.machine-top');
  const fold = await evalp(() => {
    const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    return { vh: window.innerHeight, machineBottom: Math.round(document.querySelector('.machine').getBoundingClientRect().bottom), stageBg: getComputedStyle(document.querySelector('.stage')).backgroundImage.slice(0, 80), undertray: g('.undertray'), collection: g('#collection-btn') };
  });
  console.log('FOLD ' + JSON.stringify(fold));

  // ---------- SELECT A3 MYTHIC ----------
  await evalp(() => window.__sv.setEnergy(3));
  await evalp(() => window.__sv.select(2));
  await wait(400);
  await shot('06-a3-selected-full.png');
  await clip('07-a3-selected-glass.png', '.glass');

  // ---------- VEND: dense coil/drop/chute ----------
  await evalp(() => window.__sv.vend());
  // coil phase (COIL_MS=1100)
  await wait(160);  await clip('08-coil-t160.png', '.glass');
  await wait(240);  await clip('09-coil-t400.png', '.glass');     // ~400
  await wait(300);  await clip('10-coil-t700.png', '.glass');     // ~700
  await wait(280);  await shot('11-coil-t980-full.png');          // ~980, near tip
  // drop phase (DROP_MS=650 after 1100)
  await wait(200);  await clip('12-drop-t1180.png', '.glass');    // ~1180 just fell
  await wait(180);  await clip('13-drop-t1360.png', '.glass');    // ~1360 mid-fall (solid?)
  await wait(180);  await shot('14-drop-t1540-full.png');         // ~1540 near chute
  await wait(220);  await clip('15-drop-t1760.png', '.glass');    // ~1760
  // chute lit (~2000)
  await wait(320);  await shot('16-chute-lit-full.png');          // ~2080
  await clip('17-chute-lit-control.png', '.control');
  console.log('state@chute=' + await stateOf());

  // ---------- CLAIM -> MYTHIC REVEAL ----------
  await click('#push-flap');
  await wait(420);  await shot('18-reveal-pack-center.png');      // pack lands center (~PACK_TO_CENTER 520 - flap)
  await wait(500);  await shot('19-reveal-tearing.png');          // tear
  await wait(500);  await shot('20-reveal-card1.png');            // first flip
  await wait(560);  await shot('21-reveal-card2.png');            // second flip
  await wait(560);  await shot('22-reveal-mythic-all.png');       // all revealed
  await clip('23-reveal-cards-crop.png', '#cards');
  console.log('state@reveal=' + await stateOf());
  await click('#claim-all'); await wait(700);

  // ---------- A1 CORE reveal (escalation baseline) ----------
  await evalp(() => window.__sv.setEnergy(3));
  await evalp(() => window.__sv.select(0));
  await wait(200);
  await evalp(() => window.__sv.vend());
  await wait(2150); // through coil+drop+chute
  await click('#push-flap');
  await wait(2100); // through reveal
  await shot('24-reveal-core-all.png');
  await clip('25-reveal-core-cards.png', '#cards');
  await click('#claim-all'); await wait(700);

  // ---------- A2 SIGNAL reveal (escalation mid) ----------
  await evalp(() => window.__sv.setEnergy(3));
  await evalp(() => window.__sv.select(1));
  await wait(200);
  await evalp(() => window.__sv.vend());
  await wait(2150);
  await click('#push-flap');
  await wait(2100);
  await shot('26-reveal-signal-all.png');
  await clip('27-reveal-signal-cards.png', '#cards');
  await click('#claim-all'); await wait(700);

  // ---------- COLLECTION drawer ----------
  await click('#collection-btn');
  await wait(500);
  await shot('28-collection-drawer.png');

  // ---------- ENERGY ZERO tray/undertray ----------
  await page.keyboard.press('Escape'); await wait(200);
  await evalp(() => window.__sv.setEnergy(0));
  await wait(300);
  await shot('29-energy-zero-full.png');
  await clip('30-energy-zero-undertray.png', '.undertray');

  await browser.close();
  console.log('CONSOLE_ERRORS ' + errors.length);
  errors.forEach((e) => console.log('  ' + e));
}
run().catch((e) => { console.error('RESCORE_FAIL', e); process.exit(1); });
