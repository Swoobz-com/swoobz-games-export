'use strict';
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });

  for (const dev of [
    { name: 'pixel7', width: 412, height: 915, dsf: 2.625 },
    { name: 'iphone14pro', width: 393, height: 852, dsf: 3 },
  ]) {
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
    await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.dsf, isMobile: true, hasTouch: true });
    await page.goto('http://127.0.0.1:8311/', { waitUntil: 'load' });
    await wait(700);

    const metrics = await page.evaluate(() => {
      const rr = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom }; };
      return {
        innerHeight: window.innerHeight,
        docScrollHeight: document.documentElement.scrollHeight,
        pushFlapRect: rr(document.getElementById('push-flap')),
        collectionRect: rr(document.getElementById('collection-btn')),
        legendLastRect: rr(document.querySelectorAll('.legend-row')[2]),
        hatchRect: rr(document.getElementById('hatch')),
      };
    });
    console.log(dev.name, JSON.stringify(metrics, null, 2));

    // viewport-only screenshot (NOT fullPage) -> what the user sees without scrolling
    await page.screenshot({ path: path.join(OUT, `touch-${dev.name}-FOLD-noscroll-viewport-only.png`), fullPage: false });

    await page.close();
  }
  await browser.close();
})();
