'use strict';
/* reduced-motion sanity: no console errors, marquee/coil static, reveal still reaches. */
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(700);
  const click = (s) => page.evaluate((x) => { const e = document.querySelector(x); if (e) e.click(); return !!e; }, s);
  // check computed animation on marquee + a coil path while "spinning"
  await click('[data-key="A"]'); await wait(100); await click('[data-key="3"]'); await wait(200);
  await click('[data-key="OK"]'); await wait(400);
  const anim = await page.evaluate(() => {
    const mk = getComputedStyle(document.querySelector('.marquee-track')).animationName;
    const coilEl = document.querySelector('.lane.is-spinning .coil-spin');
    const coil = coilEl ? getComputedStyle(coilEl).animationName : 'no-spin-lane';
    return { marquee: mk, coilSpin: coil };
  });
  await wait(2000); // reach chute
  await click('#push-flap'); await wait(2600);
  const st = await page.evaluate(() => window.__svState());
  await page.screenshot({ path: path.join(OUT, 'fxrm-reveal.png') });
  await browser.close();
  console.log('RM_ANIM ' + JSON.stringify(anim));
  console.log('RM_STATE_AT_REVEAL ' + st);
  console.log('RM_CONSOLE_ERRORS ' + errors.length);
  errors.forEach((e) => console.log('  ' + e));
}
run().catch((e) => { console.error('RM_FAIL', e); process.exit(1); });
