'use strict';
/* v2: realistic-user version -> scroll each target into view before tapping (like a real
   thumb would after noticing content is cut off), then drive the full loop by touch only.
   Confirms whether the rest of the loop works once the user has scrolled past the fold. */
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const DEVICES = [
  { name: 'pixel7', width: 412, height: 915, deviceScaleFactor: 2.625 },
  { name: 'iphone14pro', width: 393, height: 852, deviceScaleFactor: 3 },
];

async function scrollIntoViewAndTap(page, sel, indexInList) {
  const box = await page.evaluate((s, idx) => {
    const els = document.querySelectorAll(s);
    const el = idx != null ? els[idx] : els[0];
    if (!el) return null;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    return true;
  }, sel, indexInList);
  if (!box) return { ok: false };
  await wait(120); // let scroll settle
  const rect = await page.evaluate((s, idx) => {
    const els = document.querySelectorAll(s);
    const el = idx != null ? els[idx] : els[0];
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, top: r.top, bottom: r.bottom, vh: window.innerHeight };
  }, sel, indexInList);
  await page.touchscreen.tap(rect.x + rect.w / 2, rect.y + rect.h / 2);
  return { ok: true, rect };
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
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push('[console.error] ' + m.text()); });
    page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
    await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
    await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.deviceScaleFactor, isMobile: true, hasTouch: true });
    await page.goto(BASE, { waitUntil: 'load' });
    await wait(700);

    const shot = (name, full) => page.screenshot({ path: path.join(OUT, `touch-${dev.name}-v2-${name}.png`), fullPage: !!full });
    const devReport = {};

    // measure how much scroll is required to see the below-fold controls
    devReport.foldMetrics = await page.evaluate(() => {
      const r = (el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; };
      return {
        viewportHeight: window.innerHeight,
        docScrollHeight: document.documentElement.scrollHeight,
        legendA3: r(document.querySelectorAll('.legend-row')[2]),
        hatch: r(document.getElementById('hatch')),
        pushFlap: r(document.getElementById('push-flap')),
        collectionBtn: r(document.getElementById('collection-btn')),
      };
    });

    // scroll to bottom to see everything, screenshot proof of below-fold content
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await wait(150);
    await shot('01-scrolled-to-bottom', false);
    await page.evaluate(() => window.scrollTo(0, 0));
    await wait(150);

    // select A3 via legend row, scrolling it into view first (realistic path)
    const legendTap = await scrollIntoViewAndTap(page, '.legend-row', 2);
    devReport.legendTapScrolled = legendTap;
    await wait(250);
    devReport.afterLegendSelect = await page.evaluate(() => ({
      mini: document.getElementById('mini-text').textContent.trim(),
      selected: !!document.querySelector('.pack.is-selected'),
    }));

    // vend: OK key (in view already after scroll, re-check)
    const okTap = await scrollIntoViewAndTap(page, '[data-key="OK"]', null);
    devReport.okTapScrolled = okTap;
    await wait(600);
    await shot('02-coil-spin', false);
    await wait(1450);
    await shot('03-chute', false);
    devReport.chuteState = await page.evaluate(() => ({ hatchLit: document.getElementById('hatch').classList.contains('is-lit') }));

    // claim: scroll push-flap into view, tap
    const flapTap = await scrollIntoViewAndTap(page, '#push-flap', null);
    devReport.flapTapScrolled = flapTap;
    await wait(1000);
    await shot('04-flap-open', false);
    await wait(1900);
    await shot('05-reveal', false);
    devReport.revealState = await page.evaluate(() => {
      const claimAll = document.getElementById('claim-all');
      return { claimAllVisible: claimAll && !claimAll.hidden };
    });

    const claimAllTap = await scrollIntoViewAndTap(page, '#claim-all', null);
    devReport.claimAllTapScrolled = claimAllTap;
    await wait(500);
    await shot('06-post-claim', false);

    const collBtnTap = await scrollIntoViewAndTap(page, '#collection-btn', null);
    devReport.collBtnTapScrolled = collBtnTap;
    await wait(450);
    await shot('07-drawer', false);
    devReport.drawerState = await page.evaluate(() => {
      const d = document.getElementById('drawer-overlay');
      return { drawerOpen: d && !d.hidden, count: document.getElementById('collection-count').textContent.trim() };
    });

    devReport.errors = errors;
    report[dev.name] = devReport;
    await page.close();
  }

  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

run().catch((e) => { console.error('DRIVER_FAIL', e && e.stack ? e.stack : e); process.exit(1); });
